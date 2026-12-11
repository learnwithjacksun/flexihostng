import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

const isProd = () => process.env.NODE_ENV === "production";

function ipv4Blocked(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || // "this" network
    a === 10 || // private
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, incl. cloud metadata 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 0) || // IETF protocol assignments / TEST-NET-1
    (a === 192 && b === 168) || // private
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    a >= 224 // multicast and reserved
  );
}

function ipv6Blocked(ip: string) {
  const v = ip.toLowerCase();
  if (v === "::" || v === "::1") return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
  if (mapped) return ipv4Blocked(mapped[1]);
  return v.startsWith("fc") || v.startsWith("fd") || /^fe[89ab]/.test(v); // unique-local, link-local
}

export const isBlockedIp = (ip: string) => (isIP(ip) === 4 ? ipv4Blocked(ip) : isIP(ip) === 6 ? ipv6Blocked(ip) : true);

/**
 * Throws UnsafeUrlError unless `raw` is a URL we may POST webhooks to: https, and every address it resolves to
 * is public (no loopback, private, link-local or metadata ranges). Outside production, http://localhost is
 * allowed for testing. Call when saving the URL and again before every send (DNS can change).
 */
export async function assertPublicUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Enter a valid URL");
  }
  if (url.username || url.password) throw new UnsafeUrlError("The URL must not contain credentials");

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1";
  if (!isProd() && local) {
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("Use an http(s) URL");
    return url;
  }
  if (url.protocol !== "https:") throw new UnsafeUrlError("The URL must start with https://");
  if (local || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new UnsafeUrlError("The URL must point to a public server");
  }

  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true, verbatim: true })).map((a) => a.address);
    } catch {
      throw new UnsafeUrlError("That host name could not be resolved");
    }
  }
  if (!addresses.length || addresses.some(isBlockedIp)) throw new UnsafeUrlError("The URL must point to a public server");
  return url;
}
