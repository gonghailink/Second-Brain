import { describe, it, expect } from "vitest";
import { getOrCreateVapidKeys, vapidAuthHeader, parseStoredVapidKeys } from "../../src/push/vapid";
import { makeMemoryKV } from "../helpers/make-env";
import type { Env } from "../../src/env";

const envWith = (kv: KVNamespace) => ({ OAUTH_KV: kv }) as unknown as Env;

describe("brain174 vapid stored face", () => {
  it("regenerates over corrupt/planted key blobs instead of throwing forever", async () => {
    const planted = [
      "not json",
      '"a string"',
      JSON.stringify({ publicKey: 42, privateKey: null }),
      JSON.stringify({ publicKey: "AAAA", privateKey: "AAAA" }),
      JSON.stringify({ publicKey: "B" + "A".repeat(86), privateKey: "A".repeat(43), extra: 1 }),
      "x".repeat(100_000),
    ];
    for (const blob of planted) {
      const kv = makeMemoryKV();
      await kv.put("push:vapid", blob);
      const keys = await getOrCreateVapidKeys(envWith(kv));
      expect(keys.publicKeyRaw).toHaveLength(65);
      expect(keys.publicKeyRaw[0]).toBe(0x04);
      expect(keys.privateKeyRaw).toHaveLength(32);
      // The overwrite is producer-shaped and re-reads clean.
      expect(parseStoredVapidKeys(await kv.get("push:vapid"))).not.toBeNull();
    }
  });

  it("keeps a clean stored pair byte-for-byte", async () => {
    const kv = makeMemoryKV();
    const first = await getOrCreateVapidKeys(envWith(kv));
    const storedBefore = await kv.get("push:vapid");
    const second = await getOrCreateVapidKeys(envWith(kv));
    expect([...second.publicKeyRaw]).toEqual([...first.publicKeyRaw]);
    expect(await kv.get("push:vapid")).toBe(storedBefore);
  });

  it("omits a planted push origin from the JWT sub, keeps a real origin", async () => {
    for (const bad of ["https://example.com/path", "javascript:alert(1)", "\ud800https://x.example", "https://" + "a".repeat(3000) + ".example"]) {
      const kv = makeMemoryKV();
      await kv.put("push:origin", bad);
      const header = await vapidAuthHeader(envWith(kv), "https://push.example.com/s1");
      const jwt = header.match(/^vapid t=([^,]+),/)![1];
      const { fromBase64Url } = await import("../../src/push/base64url");
      const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(jwt.split(".")[1])));
      expect(payload.sub).toBeUndefined();
      expect(header).not.toContain("\uFFFD");
    }
    const kv = makeMemoryKV();
    await kv.put("push:origin", "https://brain.example.com");
    const header = await vapidAuthHeader(envWith(kv), "https://push.example.com/s1");
    const jwt = header.match(/^vapid t=([^,]+),/)![1];
    const { fromBase64Url } = await import("../../src/push/base64url");
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(jwt.split(".")[1])));
    expect(payload.sub).toBe("https://brain.example.com");
  });
});
