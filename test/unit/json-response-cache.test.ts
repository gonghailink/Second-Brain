import { describe, expect, it } from "vitest";
import { json } from "../../src/lib/http";

// Firewall (registry: REST response cache face): every REST route answers
// through json() — authenticated brain data (entries, export, team roster).
// Deny faces already carry private, no-store, and the prompt-capsule success
// face sets private + Vary: Authorization explicitly, but the shared json()
// success/error helper set no Cache-Control at all, leaving authenticated
// responses to heuristic browser/shared-cache storage.
describe("json() response cache headers", () => {
  it("marks success responses private, no-store", () => {
    const res = json({ ok: true, entries: [] });
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("marks error responses private, no-store", () => {
    const res = json({ ok: false, error: "nope" }, 400);
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
