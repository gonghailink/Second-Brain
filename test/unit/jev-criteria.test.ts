import { describe, it, expect } from "vitest";
import {
  buildJevMessages,
  JEV_CONTENT_HEAD_CHARS,
  JEV_CONTENT_TAIL_CHARS,
} from "../../src/jev/criteria";

function lone(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

describe("buildJevMessages", () => {
  it("brain body112: head/tail budget cuts never split a surrogate pair", () => {
    // Astral char straddling the 8000 head cut and another straddling
    // the tail window start: both dropped whole, no lone surrogate
    // reaches the judge prompt (body106 would refuse the whole call).
    const head = "a".repeat(JEV_CONTENT_HEAD_CHARS - 1) + "\u{1F600}";
    const mid = "b".repeat(100);
    const tail = "\u{1F600}" + "c".repeat(JEV_CONTENT_TAIL_CHARS - 1);
    const content = head + mid + tail;
    const user = buildJevMessages({ content, source: "test", machine: true })[1].content;
    expect(lone(user)).toBe(false);
    expect(user).not.toContain("\u{1F600}");
    expect(user).toContain("中段因判决输入预算省略");
  });

  it("keeps pairs wholly inside the head/tail windows intact", () => {
    const content =
      "\u{1F600}" + "a".repeat(JEV_CONTENT_HEAD_CHARS) +
      "b".repeat(100) +
      "c".repeat(JEV_CONTENT_TAIL_CHARS - 2) + "\u{1F600}";
    const user = buildJevMessages({ content, source: "test", machine: false })[1].content;
    expect(lone(user)).toBe(false);
    expect(user.split("\u{1F600}").length - 1).toBe(2);
  });

  it("short content passes through untruncated", () => {
    const user = buildJevMessages({ content: "短 \u{1F600}", source: "", machine: false })[1].content;
    expect(user).toContain("短 \u{1F600}");
    expect(user).not.toContain("中段因判决输入预算省略");
  });
});
