/**
 * Brain215: REST write bodies were byte-capped (2MiB / 32MiB import)
 * but nesting depth was unbounded — a small body nesting brackets
 * ~1M deep reached every handler's request.json() as a depth bomb,
 * before identity or any field limit. The cap now also scans bracket
 * depth (strings/escapes do not count) and refuses past 64, the same
 * bound as the external-AI / Notion response depth faces.
 */
import { describe, it, expect } from "vitest";
import {
  capRestWriteBody,
  REST_WRITE_MAX_JSON_DEPTH,
} from "../../src/lib/rest-body-cap";

function post(path: string, body: string): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer x" },
    body,
  });
}

describe("REST write-body depth face", () => {
  it("passes a clean body whose strings hold brackets and escapes", async () => {
    const body = JSON.stringify({
      content: "code: [[[[{{{{ \"quoted\" \\\\ ]]]]}}}} 𐀀",
      tags: ["a", "b"],
      meta: { nested: { ok: true } },
    });
    const capped = await capRestWriteBody(post("/capture", body), "/capture");
    expect(capped).not.toBeNull();
    expect(await capped!.text()).toBe(body);
  });

  it("refuses depth past the cap, at-cap passes", async () => {
    const atCap = "[".repeat(REST_WRITE_MAX_JSON_DEPTH) + "]".repeat(REST_WRITE_MAX_JSON_DEPTH);
    expect(await capRestWriteBody(post("/capture", atCap), "/capture")).not.toBeNull();
    const over = "[".repeat(REST_WRITE_MAX_JSON_DEPTH + 1) + "]".repeat(REST_WRITE_MAX_JSON_DEPTH + 1);
    expect(await capRestWriteBody(post("/capture", over), "/capture")).toBeNull();
    const bomb = `{"a":`.repeat(5000) + "1" + "}".repeat(5000);
    expect(await capRestWriteBody(post("/chat", bomb), "/chat")).toBeNull();
    // /import carries the same depth bound under its byte headroom.
    expect(await capRestWriteBody(post("/import", over), "/import")).toBeNull();
  });

  it("escaped quotes do not end the string early", async () => {
    const body = JSON.stringify({ content: 'x\\"'.repeat(200) + "[".repeat(200) });
    const capped = await capRestWriteBody(post("/capture", body), "/capture");
    expect(capped).not.toBeNull();
    expect(await capped!.text()).toBe(body);
  });
});
