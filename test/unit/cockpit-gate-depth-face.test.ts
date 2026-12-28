import { describe, expect, it } from "vitest";
import {
  gateJsonTooDeep,
  parseLoginToken,
  parseSession,
  parseTicketMintBody,
} from "../../src/lib/cockpit-gate-core";

const bomb = (n: number) => "[".repeat(n) + "]".repeat(n);

describe("cockpit gate depth face (brain230)", () => {
  it("producer shapes pass, brackets in strings do not count", () => {
    expect(parseTicketMintBody("{}")).toBe(true);
    expect(parseLoginToken(JSON.stringify({ token: "a[b{c\"d" }))).toBe('a[b{c"d');
    expect(parseSession(JSON.stringify({ userId: "u[1]", role: "member", exp: 4102444800 })))
      .toEqual({ userId: "u[1]", role: "member", exp: 4102444800 });
    expect(gateJsonTooDeep(JSON.stringify({ x: "[[[[[[[[[[" }))).toBe(false);
  });

  it("depth bombs inside char caps are refused on all three faces", () => {
    expect(parseTicketMintBody(bomb(400))).toBe(false);
    expect(parseLoginToken(JSON.stringify({ token: "t", x: JSON.parse(bomb(100)) }))).toBeNull();
    expect(parseLoginToken(`{"token":${bomb(1000)}}`)).toBeNull();
    expect(parseSession(`{"userId":${bomb(400)},"role":"member","exp":1}`)).toBeNull();
  });

  it("at-cap depth 8 passes the scan, 9 refused", () => {
    expect(gateJsonTooDeep(bomb(8))).toBe(false);
    expect(gateJsonTooDeep(bomb(9))).toBe(true);
    expect(gateJsonTooDeep('{"a":'.repeat(8) + "1" + "}".repeat(8))).toBe(false);
    expect(gateJsonTooDeep('{"a":'.repeat(9) + "1" + "}".repeat(9))).toBe(true);
  });
});
