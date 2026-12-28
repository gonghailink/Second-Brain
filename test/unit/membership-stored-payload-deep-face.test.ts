import { describe, expect, it } from "vitest";
import {
  parseStoredPayload, parseStoredTags,
} from "../../src/lib/membership-stored-payload-core";

describe("membership stored payload deep face", () => {
  it("clean producer shape kept incl astral + nested", () => {
    const r = parseStoredPayload(JSON.stringify({
      task_id: "t1", title: "跟进😀\n第二行",
      meta: { n: 1.5, ok: true, list: ["a", 2, null] },
    }));
    expect(r?.task_id).toBe("t1");
    expect(r?.title).toBe("跟进😀\n第二行");
    expect((r?.meta as any).list).toEqual(["a", 2, null]);
    expect(Object.getPrototypeOf(r)).toBeNull();
  });
  it("polluted nested rows skip whole, zero U+FFFD echo", () => {
    const deep = '{"a":'.repeat(200) + "1" + "}".repeat(200);
    for (const bad of [
      '{"title":"\\ud800x"}', '{"title":"\\udc00"}',
      '{"title":"bad�"}', '{"title":"a\\u0001b"}',
      '{"__proto__":{"x":1}}', '{"constructor":1}',
      '{"n":1e999}', '{"a":{"b":"\\udfff"}}',
      '{"' + "k".repeat(200) + '":1}', deep,
      '{"list":[1,"\\ud800"]}',
    ]) {
      expect(parseStoredPayload(bad)).toBeNull();
    }
  });
  it("tags: dirty dropped, clean astral kept", () => {
    expect(parseStoredTags('["image","\\ud800","bad�","页😀"]'))
      .toEqual(["image", "页😀"]);
  });
});
