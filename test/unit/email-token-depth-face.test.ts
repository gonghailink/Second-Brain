import { describe, it, expect } from "vitest";
import { parseEmailToken } from "../../src/integrations/email";

// Brain219: 16Ki cap left nesting unbounded; producer is one flat object.
describe("parseEmailToken depth face", () => {
  it("keeps flat producer token, brackets inside strings do not count", () => {
    const token = JSON.stringify({ email: "a@b.com", appPassword: "pw-[{((\"-1234" });
    expect(parseEmailToken(token)).toEqual({ email: "a@b.com", appPassword: 'pw-[{(("-1234' });
  });

  it("rejects depth bombs in unknown fields, at-cap nesting passes shape scan", () => {
    const nest = (n: number) => "[".repeat(n) + "]".repeat(n);
    const bomb = `{"email":"a@b.com","appPassword":"pw","x":${nest(2000)}}`;
    expect(bomb.length).toBeLessThan(16_384);
    expect(() => parseEmailToken(bomb)).toThrow(/reconnect/);
    // depth: outer object 1 + 7 arrays = 8 at cap, still parses (unknown field ignored)
    const atCap = `{"email":"a@b.com","appPassword":"pw","x":${nest(7)}}`;
    expect(parseEmailToken(atCap)).toEqual({ email: "a@b.com", appPassword: "pw" });
    const overCap = `{"email":"a@b.com","appPassword":"pw","x":${nest(8)}}`;
    expect(() => parseEmailToken(overCap)).toThrow(/reconnect/);
  });
});
