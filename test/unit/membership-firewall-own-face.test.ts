import { describe, expect, it } from "vitest";
import {
  findForbiddenField,
  validateIntentBody,
} from "../../src/lib/membership-firewall";

describe("membership firewall own face", () => {
  it("hidden/accessor/symbol forbidden fields refuse, getter never called", () => {
    let calls = 0;
    const hidden: any = { package_id: "pkg" };
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect(findForbiddenField(hidden)).toBe("sellable");
    const acc: any = {};
    Object.defineProperty(acc, "price", {
      enumerable: true,
      get() { calls++; return 1; },
    });
    expect(findForbiddenField(acc)).toBe("price");
    expect(calls).toBe(0);
    expect(findForbiddenField({ [Symbol("x")]: 1 })).toBe("__symbol_key__");
    expect(findForbiddenField({ nested: [{ charging: true }] })).toBe("charging");
    expect(findForbiddenField({ package_id: "pkg𐀀" })).toBeNull();
  });

  it("inherited package_id does not impersonate; ghost/accessor refuse", () => {
    const inherited = Object.create({ package_id: "pkg" });
    expect(validateIntentBody(inherited)).toBe("bad_package_id");
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "package_id", {
      enumerable: true,
      get() { calls++; return "pkg"; },
    });
    expect(validateIntentBody(acc)).toBe("bad_body");
    expect(calls).toBe(0);
    const ghost: any = { package_id: "pkg" };
    Object.defineProperty(ghost, "coupon", { value: "x", enumerable: false });
    expect(validateIntentBody(ghost)).toBe("bad_body");
    expect(validateIntentBody({ package_id: "pkg", ["\ud800"]: 1 }))
      .toBe("unknown_field");
  });

  it("clean producer shape passes, astral package id kept", () => {
    expect(validateIntentBody({ package_id: "pkg𐀀", period: "year" })).toBeNull();
    expect(validateIntentBody({ package_id: "pkg" })).toBeNull();
  });
});
