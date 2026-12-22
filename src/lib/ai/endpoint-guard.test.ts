import { describe, expect, it, vi } from "vitest";
import { EndpointBlockedError } from "./errors";
import { assertSafeEndpoint, checkEndpointUrl, guardedFetch, isPublicAddress } from "./endpoint-guard";

const resolveTo = (...addresses: string[]) => async () => addresses;

async function reason(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    expect(err).toBeInstanceOf(EndpointBlockedError);
    return (err as EndpointBlockedError).reason;
  }
  return "resolved";
}

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1", "127.8.9.10", "10.0.0.1", "10.255.255.255", "172.16.0.1", "172.31.255.255",
    "192.168.1.1", "169.254.169.254", "169.254.0.1", "100.64.0.1", "100.127.255.255", "0.0.0.0",
    "224.0.0.1", "239.255.255.250", "255.255.255.255",
  ])("blocks IPv4 %s", (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });

  it.each(["8.8.8.8", "1.1.1.1", "172.15.255.255", "172.32.0.1", "100.63.255.255", "100.128.0.1", "192.169.0.1", "169.253.1.1"])(
    "allows public IPv4 %s",
    (ip) => {
      expect(isPublicAddress(ip)).toBe(true);
    },
  );

  it.each([
    "::1", "::", "fc00::1", "fd12:3456:789a::1", "fe80::1", "fe80::1%eth0", "febf::1", "ff02::1",
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:8.8.8.8", "::ffff:169.254.169.254", "::127.0.0.1",
    "64:ff9b::10.0.0.1",
  ])("blocks IPv6 %s (incl. IPv4-mapped)", (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });

  it.each(["2001:4860:4860::8888", "2606:4700:4700::1111", "64:ff9b::808:808"])("allows public IPv6 %s", (ip) => {
    expect(isPublicAddress(ip)).toBe(true);
  });

  it("treats anything that is not an IP as unsafe", () => {
    expect(isPublicAddress("example.com")).toBe(false);
    expect(isPublicAddress("1.2.3")).toBe(false);
  });
});

describe("checkEndpointUrl", () => {
  it("accepts a plain https URL", () => {
    expect(checkEndpointUrl("https://llm.example.com/v1", false).hostname).toBe("llm.example.com");
  });

  it.each([
    ["not a url", "invalid_url"],
    ["http://llm.example.com/v1", "not_https"],
    ["ftp://llm.example.com/v1", "not_https"],
    ["https://user:pass@llm.example.com/v1", "credentials"],
    ["https://user@llm.example.com/v1", "credentials"],
    ["https://llm.example.com/v1#x", "fragment"],
    ["https://llm.example.com/v1#", "fragment"],
    ["https://llm.example.com/v1?a=b", "invalid_url"],
  ])("rejects %s (%s)", (raw, expected) => {
    try {
      checkEndpointUrl(raw, false);
      expect.unreachable();
    } catch (err) {
      expect((err as EndpointBlockedError).reason).toBe(expected);
    }
  });
});

describe("assertSafeEndpoint", () => {
  it("returns the normalised base URL for a public host", async () => {
    await expect(
      assertSafeEndpoint("https://llm.example.com/v1/", { allowLocal: false, resolve: resolveTo("93.184.216.34") }),
    ).resolves.toBe("https://llm.example.com/v1");
  });

  it("rejects when ANY resolved address is internal", async () => {
    expect(
      await reason(assertSafeEndpoint("https://mixed.example.com/v1", { allowLocal: false, resolve: resolveTo("93.184.216.34", "10.0.0.5") })),
    ).toBe("blocked_address");
  });

  it("rejects IP literals without DNS, including bracketed IPv6", async () => {
    const resolve = vi.fn(resolveTo("93.184.216.34"));
    expect(await reason(assertSafeEndpoint("https://169.254.169.254/latest", { allowLocal: false, resolve }))).toBe("blocked_address");
    expect(await reason(assertSafeEndpoint("https://[::1]:8443/v1", { allowLocal: false, resolve }))).toBe("blocked_address");
    expect(await reason(assertSafeEndpoint("https://[::ffff:10.0.0.1]/v1", { allowLocal: false, resolve }))).toBe("blocked_address");
    expect(resolve).not.toHaveBeenCalled();
  });

  it("reports an unresolvable host as dns_failed", async () => {
    const resolve = async () => {
      throw new Error("getaddrinfo ENOTFOUND nope.invalid");
    };
    expect(await reason(assertSafeEndpoint("https://nope.invalid/v1", { allowLocal: false, resolve }))).toBe("dns_failed");
  });

  it("never puts the resolved internal address into the error message", async () => {
    try {
      await assertSafeEndpoint("https://sneaky.example.com/v1", { allowLocal: false, resolve: resolveTo("10.11.12.13") });
      expect.unreachable();
    } catch (err) {
      expect((err as Error).message).not.toContain("10.11.12.13");
      expect((err as Error).message).not.toContain("sneaky.example.com");
    }
  });

  it("allows local addresses (and http to them) only when the operator opts in", async () => {
    await expect(
      assertSafeEndpoint("http://gpu-box.lan:8000/v1", { allowLocal: true, resolve: resolveTo("192.168.1.20") }),
    ).resolves.toBe("http://gpu-box.lan:8000/v1");
    // http to a public host stays refused even with the opt-in: the key would travel in clear text.
    expect(await reason(assertSafeEndpoint("http://llm.example.com/v1", { allowLocal: true, resolve: resolveTo("93.184.216.34") }))).toBe("not_https");
  });

  it("reads ALLOW_LOCAL_AI_ENDPOINTS when allowLocal is not given, default off", async () => {
    const previous = process.env.ALLOW_LOCAL_AI_ENDPOINTS;
    try {
      delete process.env.ALLOW_LOCAL_AI_ENDPOINTS;
      expect(await reason(assertSafeEndpoint("https://127.0.0.1/v1", { resolve: resolveTo() }))).toBe("blocked_address");
      process.env.ALLOW_LOCAL_AI_ENDPOINTS = "true";
      await expect(assertSafeEndpoint("https://127.0.0.1/v1", { resolve: resolveTo() })).resolves.toBe("https://127.0.0.1/v1");
    } finally {
      if (previous === undefined) delete process.env.ALLOW_LOCAL_AI_ENDPOINTS;
      else process.env.ALLOW_LOCAL_AI_ENDPOINTS = previous;
    }
  });
});

describe("guardedFetch", () => {
  it("checks the address before every request and never follows redirects", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    const f = guardedFetch({ allowLocal: false, resolve: resolveTo("93.184.216.34"), fetchImpl });
    await f("https://llm.example.com/v1/chat/completions", { method: "POST" });
    expect((fetchImpl.mock.calls[0] as unknown[])[1]).toMatchObject({ method: "POST", redirect: "manual" });
  });

  it("refuses an internal address before sending anything", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}"));
    const f = guardedFetch({ allowLocal: false, resolve: resolveTo("127.0.0.1"), fetchImpl });
    expect(await reason(f("https://rebind.example.com/v1/models"))).toBe("blocked_address");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("treats a redirect as a failure", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
    const f = guardedFetch({ allowLocal: false, resolve: resolveTo("93.184.216.34"), fetchImpl });
    expect(await reason(f(new URL("https://llm.example.com/v1/models")))).toBe("redirect");
  });
});
