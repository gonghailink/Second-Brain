/**
 * Firewall: member-supplied URLs the Worker fetches server-side (calendar
 * feed, push endpoint) must never point at a credentialed, loopback, or
 * private literal address (SSRF into metadata/internal services). DNS
 * names cannot be resolved ahead of fetch in Workers, so this guards the
 * literal forms; redirect hops must be re-checked or not followed.
 */
export function isPublicHttpsUrl(u: URL): boolean {
  if (u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return false;
  }
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    const priv =
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19));
    if (priv) return false;
  }
  if (host.includes(":")) {
    const priv =
      host === "::" || host === "::1" ||
      /^f[cd]/.test(host) || /^fe[89ab]/.test(host) || host.startsWith("ff") ||
      host.startsWith("2001:db8");
    if (priv) return false;
  }
  return true;
}
