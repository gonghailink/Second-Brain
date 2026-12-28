import { describe, expect, it } from "vitest";
import { parseStoredRecallIds } from "../../src/recall/log";

describe("brain228 recall log ids depth face", () => {
  it("flat producer shape and brackets inside strings pass intact", () => {
    expect(parseStoredRecallIds(JSON.stringify(["e1", "e[{\"\\\\\"]", "e1"]))).toEqual(["e1", "e[{\"\\\\\"]"]);
    expect(parseStoredRecallIds("[]")).toEqual([]);
  });

  it("depth bombs read absent inside the char budget", () => {
    expect(parseStoredRecallIds("[".repeat(2000) + "]".repeat(2000))).toBeNull();
    expect(parseStoredRecallIds('{"a":'.repeat(100) + "1" + "}".repeat(100))).toBeNull();
    // A valid-looking id list carrying one deep unknown element is
    // unverifiable whole, never partially read.
    expect(parseStoredRecallIds(`["e1",${"[".repeat(50)}${"]".repeat(50)}]`)).toBeNull();
  });

  it("at-cap depth passes the scan, one over refuses", () => {
    // Depth 8: scan passes, then the producer-shape check refuses the
    // nested element — either way absent, but not by the depth gate.
    // Depth 9 refuses at the gate. Both read absent; the flat shape
    // above proves the gate does not eat producer rows.
    expect(parseStoredRecallIds("[".repeat(8) + "]".repeat(8))).toBeNull();
    expect(parseStoredRecallIds("[".repeat(9) + "]".repeat(9))).toBeNull();
    expect(parseStoredRecallIds(JSON.stringify(["[[[[[[[[[["]))).toEqual(["[[[[[[[[[["]);
  });
});
