import { describe, it, expect } from "vitest";
import { parseEmailToken } from "../../src/integrations/email";

// Brain144: CRLF in either credential injected IMAP commands past esc()
// (quote/backslash only); oversized/lone-surrogate tokens parsed whole.
describe("parseEmailToken producer face", () => {
  it("rejects IMAP injection and control/lone-surrogate credentials", () => {
    const bad = [
      { email: "a@b.com\r\nA999 DELETE INBOX", appPassword: "pw" },
      { email: "a@b.com", appPassword: "pw\r\nA999 LOGOUT" },
      { email: "a b@c.com", appPassword: "pw" },
      { email: "a@b.com", appPassword: "pw\u0000x" },
      { email: "a\ud800@b.com", appPassword: "pw" },
      { email: "a@b.com", appPassword: "pw\udc00" },
      { email: `${"a".repeat(250)}@b.com`, appPassword: "pw" },
      { email: "a@b.com", appPassword: "p".repeat(257) },
    ];
    for (const o of bad) expect(() => parseEmailToken(JSON.stringify(o))).toThrow(/reconnect/);
    expect(() => parseEmailToken(JSON.stringify(["a@b.com", "pw"]))).toThrow(/reconnect/);
    expect(() => parseEmailToken(" ".repeat(16_385))).toThrow(/reconnect/);
  });

  it("keeps producer shapes: trimmed email, spaced app password, astral chars", () => {
    const token = JSON.stringify({ email: "  test@x.com  ", appPassword: "abcd efgh ijkl mnop" });
    expect(parseEmailToken(token)).toEqual({ email: "test@x.com", appPassword: "abcd efgh ijkl mnop" });
    const astral = JSON.stringify({ email: "a@b.com", appPassword: "pw-😀-1234" });
    const creds = parseEmailToken(astral);
    expect(creds.appPassword).toBe("pw-😀-1234");
    expect(creds.appPassword).not.toContain("\ufffd");
  });
});
