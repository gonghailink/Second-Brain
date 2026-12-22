import { describe, it, expect } from "vitest";
import {
  createBufferedReader,
  MAX_IMAP_LINE_BYTES,
  MAX_IMAP_LITERAL_BYTES,
} from "../../src/integrations/imap";

// The IMAP host is user-supplied and its server is untrusted: a malicious or
// compromised server must not be able to stream unbounded bytes into isolate
// memory (no CRLF ever, or a giant declared literal) inside the read timeout.
describe("IMAP buffered reader caps", () => {
  it("rejects a line that grows past the cap without a CRLF", async () => {
    const chunk = new Uint8Array(64 * 1024).fill(0x61); // 'a', no CRLF
    let reads = 0;
    const reader = createBufferedReader(async () => {
      reads++;
      return chunk;
    });
    await expect(reader.readLine()).rejects.toThrow(/too large/i);
    // Stops at the cap instead of buffering forever.
    expect(reads).toBeLessThanOrEqual(MAX_IMAP_LINE_BYTES / chunk.length + 1);
  });

  it("rejects a declared literal larger than the cap before reading it", async () => {
    let reads = 0;
    const reader = createBufferedReader(async () => {
      reads++;
      return new Uint8Array(1024);
    });
    await expect(reader.readBytes(MAX_IMAP_LITERAL_BYTES + 1)).rejects.toThrow(/too large/i);
    expect(reads).toBe(0);
  });

  it("still reads normal lines and literals", async () => {
    const enc = new TextEncoder();
    const chunks = [enc.encode("* OK ready\r\n* 3 FETCH (UID 9 {5}\r\nhello"), enc.encode(")\r\n")];
    const reader = createBufferedReader(async () => chunks.shift() ?? null);
    expect(await reader.readLine()).toBe("* OK ready");
    expect(await reader.readLine()).toBe("* 3 FETCH (UID 9 {5}");
    expect(new TextDecoder().decode(await reader.readBytes(5))).toBe("hello");
    expect(await reader.readLine()).toBe(")");
  });
});
