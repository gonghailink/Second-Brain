import { describe, it, expect } from "vitest";
import { parseImapSearchUids, MAX_IMAP_SEARCH_UIDS } from "../../src/integrations/imap";

// Brain186: SEARCH reply was bare split/map(Number) — duplicates,
// fractions and >uint32 values passed, and ~150k UIDs from one 1MiB
// line were joined into a single unbounded FETCH.
describe("IMAP SEARCH uid face", () => {
  it("keeps clean producer shape, dedupes", () => {
    expect(parseImapSearchUids("")).toEqual([]);
    expect(parseImapSearchUids("  3 1 3 4294967295 ")).toEqual([3, 1, 4294967295]);
  });
  it("drops planted non-uid tokens", () => {
    expect(parseImapSearchUids("0 -1 1.5 1e3 4294967296 99999999999 abc 7")).toEqual([7]);
  });
  it("fails closed past the cap instead of truncating", () => {
    const raw = Array.from({ length: MAX_IMAP_SEARCH_UIDS + 1 }, (_, i) => i + 1).join(" ");
    expect(() => parseImapSearchUids(raw)).toThrow(/too large/);
    const atCap = Array.from({ length: MAX_IMAP_SEARCH_UIDS }, (_, i) => i + 1).join(" ");
    expect(parseImapSearchUids(atCap)).toHaveLength(MAX_IMAP_SEARCH_UIDS);
  });
});
