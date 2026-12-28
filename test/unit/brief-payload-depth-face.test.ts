import { describe, expect, it } from "vitest";
import { storedChangePayload } from "../../src/brief/changes";

describe("brain208 brief payload depth face", () => {
  it("shallow producer payloads parse whole, brackets inside strings do not count", () => {
    expect(storedChangePayload(JSON.stringify({
      client: "tool😀", reasons: ["burst"], status: "draft", trash: true,
      note: "[[[[{{{{ not nesting \" ]]]]",
    }))).toEqual({
      client: "tool😀", reasons: ["burst"], status: "draft", trash: true,
      note: "[[[[{{{{ not nesting \" ]]]]",
    });
    // 10-deep unknown field is within headroom.
    let deep: unknown = 1;
    for (let i = 0; i < 10; i++) deep = [deep];
    expect(storedChangePayload(JSON.stringify({ trash: true, deep })).trash).toBe(true);
  });

  it("over-deep nesting reads as no payload, never a partial parse", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 40; i++) deep = [deep];
    expect(storedChangePayload(JSON.stringify({ trash: true, deep }))).toEqual({});
    const raw = `{"status":"draft","x":${"[".repeat(2000)}1${"]".repeat(2000)}}`;
    expect(raw.length).toBeLessThan(16_384);
    expect(storedChangePayload(raw)).toEqual({});
  });

  it("corrupt, string-form, array-form and oversized payloads still read empty", () => {
    expect(storedChangePayload("{oops")).toEqual({});
    expect(storedChangePayload('"trash"')).toEqual({});
    expect(storedChangePayload("[true]")).toEqual({});
    expect(storedChangePayload(JSON.stringify({ client: "x".repeat(20_000) }))).toEqual({});
  });
});
