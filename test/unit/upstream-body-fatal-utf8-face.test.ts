/**
 * Brain155: calendar ICS / Notion JSON / announce ack bounded readers
 * decoded non-fatally — invalid UTF-8 from an untrusted upstream silently
 * became U+FFFD inside mirrored memory entries (or an ack checked for
 * "stored"). Producer shapes are UTF-8; bad bytes now reject the whole
 * body, in-bound astral text intact.
 */
import { describe, it, expect } from "vitest";
import { readIcsBody } from "../../src/integrations/calendar";
import { readNotionJsonCapped } from "../../src/integrations/notion";
import { readAnnounceBody } from "../../src/routes/announce";

const bad = (...parts: (string | number[])[]) => {
  const enc = new TextEncoder();
  const chunks = parts.map(p => typeof p === "string" ? enc.encode(p) : new Uint8Array(p));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return new Response(out, { status: 200 });
};

describe("upstream body fatal utf8 face", () => {
  it("rejects bad-byte ICS/Notion bodies whole, astral text intact", async () => {
    await expect(readIcsBody(bad("BEGIN:VCALENDAR\r\nSUMMARY:caf", [0xff], "\r\nEND:VCALENDAR"))).rejects.toThrow();
    await expect(readIcsBody(bad("BEGIN:VCALENDAR\r\nSUMMARY:party \u{1F389}\r\nEND:VCALENDAR")))
      .resolves.toContain("\u{1F389}");
    await expect(readNotionJsonCapped(bad('{"name":"caf', [0xc3, 0x28], '"}'))).rejects.toThrow();
    await expect(readNotionJsonCapped(bad('{"name":"party \u{1F389}"}')))
      .resolves.toEqual({ name: "party \u{1F389}" });
  });

  it("bad-byte announce ack is unverifiable null, clean ack intact", async () => {
    await expect(readAnnounceBody(bad('{"text":"stored', [0xff], '"}'))).resolves.toBeNull();
    await expect(readAnnounceBody(bad('{"text":"stored \u{1F389}"}')))
      .resolves.toBe('{"text":"stored \u{1F389}"}');
  });
});
