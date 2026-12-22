// Stripe-shaped webhook signature verification (mother-internal).
//
// The membership firewall admits the webhook narrow route before the
// session gate; this verifier is the only thing standing between the
// public internet and entitlement issuance, so it fails closed on every
// malformed input: no secret, no/garbled timestamp, stale or future
// timestamp beyond tolerance, no v1 signature, or any mismatch.
//
// Stripe scheme: header `t=<unix>,v1=<hex>[,v1=<hex>...]`, signed payload
// is `${t}.${rawBody}`, HMAC-SHA256 with the endpoint secret. Multiple
// v1 values appear during secret rotation; any one match passes.
// The secret arrives only via a Worker secret binding injected by the
// chair; it is never a var, never logged, never sent to the panel.

export const STRIPE_WEBHOOK_TOLERANCE_SECONDS = 300;
/** Header bounds: rotation needs a handful of v1 values, not thousands.
 *  An unbounded header is free CPU for an unsigned attacker. */
export const STRIPE_SIGNATURE_MAX_HEADER_CHARS = 1024;
export const STRIPE_SIGNATURE_MAX_V1 = 8;

function parseHeader(header: string): { t: string; v1: string[] } | null {
  if (header.length > STRIPE_SIGNATURE_MAX_HEADER_CHARS) return null;
  let t = "";
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "t" && !t) t = value;
    else if (key === "v1" && value) v1.push(value);
  }
  if (!/^\d+$/.test(t) || v1.length === 0 || v1.length > STRIPE_SIGNATURE_MAX_V1) return null;
  return { t, v1 };
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Constant-time compare; length mismatch still walks the longer input. */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i % a.length] ?? 0) ^ (b[i % b.length] ?? 0);
  }
  return diff === 0;
}

export async function verifyStripeWebhookSignature(
  rawBody: string | Uint8Array,
  signatureHeader: string,
  secret: string | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds: number = STRIPE_WEBHOOK_TOLERANCE_SECONDS,
): Promise<boolean> {
  if (!secret) return false;
  const parsed = parseHeader(signatureHeader);
  if (!parsed) return false;
  const ts = Number(parsed.t);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > toleranceSeconds) {
    return false;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  // Signed payload is `${t}.` + the exact raw bytes. A string body is
  // UTF-8 encoded (JSON routes); bytes pass through untouched so invalid
  // UTF-8 cannot collapse into a colliding decoded form.
  const bodyBytes = typeof rawBody === "string" ? enc.encode(rawBody) : rawBody;
  const prefix = enc.encode(`${parsed.t}.`);
  const payload = new Uint8Array(prefix.length + bodyBytes.length);
  payload.set(prefix);
  payload.set(bodyBytes, prefix.length);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, payload));
  for (const candidate of parsed.v1) {
    const bytes = hexToBytes(candidate);
    if (bytes && timingSafeEqual(mac, bytes)) return true;
  }
  return false;
}
