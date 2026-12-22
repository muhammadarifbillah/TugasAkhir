// Server only (node:dns). Guards every server request to a base URL the user typed (custom provider).
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { EndpointBlockedError } from "./errors";

export type Resolver = (hostname: string) => Promise<string[]>;

export interface GuardOptions {
  /** Defaults to ALLOW_LOCAL_AI_ENDPOINTS=true (operator opt-in, off by default). Link-local stays blocked. */
  allowLocal?: boolean;
  resolve?: Resolver;
}

const systemResolver: Resolver = async (hostname) =>
  (await lookup(hostname, { all: true, verbatim: true })).map((a) => a.address);

export function localEndpointsAllowed(): boolean {
  return process.env.ALLOW_LOCAL_AI_ENDPOINTS === "true";
}

function ipv4Parts(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return null;
  return parts.map(Number);
}

function publicIPv4([a, b, c]: number[]): boolean {
  return !(
    a === 0 || // unspecified / "this network"
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // IETF protocol assignments, TEST-NET-1
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast, reserved, broadcast
  );
}

const isLinkLocalV4 = ([a, b]: number[]) => a === 169 && b === 254;

/** The IPv4 address carried inside mapped, translated, compatible, NAT64 or 6to4 IPv6 forms. */
function embeddedIPv4(g: number[]): number[] | null {
  const zero = (from: number, to: number) => g.slice(from, to).every((x) => x === 0);
  const last32 = [g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff];
  if (zero(0, 5) && (g[5] === 0xffff || g[5] === 0)) return last32; // ::ffff:a.b.c.d, ::a.b.c.d
  if (zero(0, 4) && g[4] === 0xffff && g[5] === 0) return last32; // ::ffff:0:a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b && (zero(2, 6) || g[2] === 1)) return last32; // NAT64
  if (g[0] === 0x2002) return [g[1] >> 8, g[1] & 0xff, g[2] >> 8, g[2] & 0xff]; // 6to4
  return null;
}

function ipv6Groups(ip: string): number[] | null {
  let s = ip.split("%")[0].toLowerCase();
  const last = s.lastIndexOf(":");
  if (s.slice(last + 1).includes(".")) {
    const v4 = ipv4Parts(s.slice(last + 1));
    if (!v4) return null;
    s = `${s.slice(0, last + 1)}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;
  const groups = [...head, ...Array<string>(fill).fill("0"), ...tail];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

function publicIPv6(g: number[]): boolean {
  const zero = (from: number, to: number) => g.slice(from, to).every((x) => x === 0);
  if (zero(0, 5) && (g[5] === 0xffff || g[5] === 0)) return false; // ::, ::1, IPv4-mapped/-compatible
  if (zero(0, 4) && g[4] === 0xffff && g[5] === 0) return false; // IPv4-translated ::ffff:0:0:0/96
  if (g[0] === 0x100 && zero(1, 4)) return false; // 100::/64 discard
  if (g[0] === 0x2002) return false; // 6to4
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0x0db8)) return false; // Teredo, documentation
  if (g[0] === 0x64 && g[1] === 0xff9b && g[2] === 1) return false; // local-use NAT64 64:ff9b:1::/48
  if ((g[0] & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return false; // link-local, old site-local
  if ((g[0] & 0xff00) === 0xff00) return false; // multicast
  if (g[0] === 0x64 && g[1] === 0xff9b && zero(2, 6)) return publicIPv4(embeddedIPv4(g)!); // NAT64 carries an IPv4 address
  return true;
}

type AddressClass = "public" | "local" | "link-local";

/** link-local (incl. cloud metadata, in any IPv6 wrapping) is refused even with ALLOW_LOCAL_AI_ENDPOINTS. */
function classifyAddress(ip: string): AddressClass {
  const bare = ip.replace(/^\[|\]$/g, "");
  const family = isIP(bare.split("%")[0]);
  if (family === 4) {
    const v4 = ipv4Parts(bare)!;
    return isLinkLocalV4(v4) ? "link-local" : publicIPv4(v4) ? "public" : "local";
  }
  const g = family === 6 ? ipv6Groups(bare) : null;
  if (!g) return "link-local"; // not an IP: never allowed
  const v4 = embeddedIPv4(g);
  if ((g[0] & 0xffc0) === 0xfe80 || (v4 && isLinkLocalV4(v4))) return "link-local";
  return publicIPv6(g) ? "public" : "local";
}

/** True only for a syntactically valid, publicly routable IP address. */
export function isPublicAddress(ip: string): boolean {
  return classifyAddress(ip) === "public";
}

/** Shape checks that need no network: https, no credentials, no fragment, no query. */
export function checkEndpointUrl(raw: string, allowLocal: boolean): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new EndpointBlockedError("invalid_url");
  }
  if (url.protocol !== "https:" && !(allowLocal && url.protocol === "http:")) throw new EndpointBlockedError("not_https");
  if (url.username || url.password) throw new EndpointBlockedError("credentials");
  if (url.hash || raw.includes("#")) throw new EndpointBlockedError("fragment");
  if (url.search || !url.hostname) throw new EndpointBlockedError("invalid_url");
  return url;
}

/**
 * Validates a user-supplied endpoint and returns it normalised (no trailing slash).
 * Rejects when ANY resolved address is internal, so a host with one public and one
 * private record cannot be used to reach the private one.
 */
export async function assertSafeEndpoint(raw: string, options: GuardOptions = {}): Promise<string> {
  const allowLocal = options.allowLocal ?? localEndpointsAllowed();
  const url = checkEndpointUrl(raw, allowLocal);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = await (options.resolve ?? systemResolver)(host);
    } catch {
      throw new EndpointBlockedError("dns_failed");
    }
  }
  if (addresses.length === 0) throw new EndpointBlockedError("dns_failed");
  const classes = addresses.map(classifyAddress);
  if (classes.includes("link-local")) throw new EndpointBlockedError("blocked_address");
  const internal = classes.filter((c) => c !== "public").length;
  if (internal > 0 && !allowLocal) throw new EndpointBlockedError("blocked_address");
  // Even with the opt-in, plain http may only reach local addresses: the key would travel in clear text.
  if (url.protocol === "http:" && internal < addresses.length) throw new EndpointBlockedError("not_https");
  return url.href.replace(/\/+$/, "");
}

/** Largest response body accepted from a user-supplied endpoint (streamed responses included). */
export const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/**
 * `fetch` for the AI SDK and the model list: re-checks the address before each request,
 * treats any redirect as a failure and stops reading past MAX_RESPONSE_BYTES.
 * shortcut: the address is resolved here and again by fetch, so a DNS-rebinding host
 * with a near-zero TTL can still swap in an internal address between the two lookups.
 * The residual risk is low: the connection is https and the certificate is checked
 * against the hostname, so an internal service would also need a valid certificate
 * for the attacker's domain. Dependency-free upgrade: send the request with node:https
 * and a `lookup` option pinned to the address validated here.
 */
export function guardedFetch(options: GuardOptions & { fetchImpl?: typeof fetch } = {}): typeof fetch {
  const fetchImpl = options.fetchImpl ?? fetch;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    await assertSafeEndpoint(url, options);
    const res = await fetchImpl(input, { ...init, redirect: "manual" });
    if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
      await res.body?.cancel();
      throw new EndpointBlockedError("redirect");
    }
    if (Number(res.headers.get("content-length")) > MAX_RESPONSE_BYTES) {
      await res.body?.cancel();
      throw new EndpointBlockedError("too_large");
    }
    if (!res.body) return res;
    let seen = 0;
    // Counts bytes as they pass, so streaming keeps working and nothing is buffered.
    const capped = res.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          seen += chunk.byteLength;
          if (seen > MAX_RESPONSE_BYTES) controller.error(new EndpointBlockedError("too_large"));
          else controller.enqueue(chunk);
        },
      }),
    );
    return new Response(capped, { status: res.status, statusText: res.statusText, headers: res.headers });
  }) as typeof fetch;
}
