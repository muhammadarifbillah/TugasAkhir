// Server only (node:dns). Guards every server request to a base URL the user typed (custom provider).
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { EndpointBlockedError } from "./errors";

export type Resolver = (hostname: string) => Promise<string[]>;

export interface GuardOptions {
  /** Defaults to ALLOW_LOCAL_AI_ENDPOINTS=true (operator opt-in, off by default). */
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

function publicIPv4([a, b]: number[]): boolean {
  return !(
    a === 0 || // unspecified / "this network"
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224 // multicast, reserved, broadcast
  );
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
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) return false; // ::, ::1, IPv4-mapped/-compatible
  if ((g[0] & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return false; // link-local, old site-local
  if ((g[0] & 0xff00) === 0xff00) return false; // multicast
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return publicIPv4([g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff]); // NAT64 carries an IPv4 address
  }
  return true;
}

/** True only for a syntactically valid, publicly routable IP address. */
export function isPublicAddress(ip: string): boolean {
  const bare = ip.replace(/^\[|\]$/g, "");
  const family = isIP(bare.split("%")[0]);
  if (family === 4) return publicIPv4(ipv4Parts(bare)!);
  if (family === 6) {
    const groups = ipv6Groups(bare);
    return groups !== null && publicIPv6(groups);
  }
  return false;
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
  const internal = addresses.filter((a) => !isPublicAddress(a)).length;
  if (internal > 0 && !allowLocal) throw new EndpointBlockedError("blocked_address");
  // Even with the opt-in, plain http may only reach local addresses: the key would travel in clear text.
  if (url.protocol === "http:" && internal < addresses.length) throw new EndpointBlockedError("not_https");
  return url.href.replace(/\/+$/, "");
}

/**
 * `fetch` for the AI SDK and the model list: re-checks the address before each request
 * and treats any redirect as a failure.
 * shortcut: the address is resolved here and again by fetch, so a DNS-rebinding host
 * with a near-zero TTL can still swap in an internal address between the two lookups.
 * Closing it needs a pinned-IP dispatcher (undici Agent with a custom lookup).
 */
export function guardedFetch(options: GuardOptions & { fetchImpl?: typeof fetch } = {}): typeof fetch {
  const fetchImpl = options.fetchImpl ?? fetch;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    await assertSafeEndpoint(url, options);
    const res = await fetchImpl(input, { ...init, redirect: "manual" });
    if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
      throw new EndpointBlockedError("redirect");
    }
    return res;
  }) as typeof fetch;
}
