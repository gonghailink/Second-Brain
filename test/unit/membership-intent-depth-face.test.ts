import { describe, expect, it } from "vitest";
import {
  parseMembershipIntentBody,
  validateIntentBody,
} from "../../src/lib/membership-firewall";

describe("membership intent body depth face (brain228)", () => {
  it("parses the flat producer shape, brackets inside strings intact", () => {
    const body = parseMembershipIntentBody(
      '{"package_id":"pkg[basic]{x}","period":"month"}',
    );
    expect(body).toEqual({ package_id: "pkg[basic]{x}", period: "month" });
    expect(validateIntentBody(body)).toBeNull();
    // Escaped quote does not end the string, so brackets after it stay
    // string content and never count toward depth.
    expect(
      parseMembershipIntentBody('{"package_id":"a\\"[[[[[[[[[["}'),
    ).toEqual({ package_id: 'a"[[[[[[[[[[' });
  });

  it("reads depth bombs as unparseable, at-cap passes", () => {
    const bomb = "[".repeat(2000) + "]".repeat(2000);
    expect(parseMembershipIntentBody(bomb)).toBeUndefined();
    const objectBomb = '{"a":'.repeat(100) + "1" + "}".repeat(100);
    expect(parseMembershipIntentBody(objectBomb)).toBeUndefined();
    // A forbidden field hidden past the cap cannot slip the gate:
    // the body reads unparseable and the route refuses bad_json.
    const hidden =
      '{"package_id":"pkg_basic","x":' +
      "[".repeat(50) +
      '{"price":1}' +
      "]".repeat(50) +
      "}";
    expect(parseMembershipIntentBody(hidden)).toBeUndefined();
    // At-cap depth 8 parses, depth 9 refuses.
    expect(parseMembershipIntentBody("[".repeat(8) + "]".repeat(8))).toEqual(
      [[[[[[[[]]]]]]]],
    );
    expect(
      parseMembershipIntentBody("[".repeat(9) + "]".repeat(9)),
    ).toBeUndefined();
  });

  it("keeps invalid JSON and scalar bodies on the old caliber", () => {
    expect(parseMembershipIntentBody("{nope")).toBeUndefined();
    expect(parseMembershipIntentBody("null")).toBeNull();
    expect(validateIntentBody(parseMembershipIntentBody("null"))).toBe(
      "bad_body",
    );
  });
});
