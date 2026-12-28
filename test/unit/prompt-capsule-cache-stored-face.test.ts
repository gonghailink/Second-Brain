import { describe, it, expect } from "vitest";
import { parseStoredPromptCapsuleCache } from "../../src/prompt-capsule/cache";
import { sha256Hex, strongEtag } from "../../src/prompt-capsule/etag";
import { serializePromptCapsule } from "../../src/prompt-capsule/serialize";
import { PROMPT_CAPSULE_MAX_CHARS, PROMPT_CAPSULE_SCHEMA } from "../../src/prompt-capsule/types";

// Brain164: the KV cache blob was two bare unbounded JSON.parse reads checked
// only for ok/schema/kind/project/workspace/team, string text, and a prompt
// hash + etag a planted blob computes over its own body — oversized text,
// arbitrary section/invalid/duplicate arrays, and lying complete/char_count
// were all served as a capsule. Only the strict producer shape rebuilds now.
describe("prompt capsule cache stored face (brain164)", () => {
  const target = { workspace: "personal" as const, team: null };

  async function producerBlob(mutate?: (payload: Record<string, unknown>) => void): Promise<string> {
    const serialized = serializePromptCapsule("core", [
      { slot: "identity", sourceEntryId: "entry-1", content: "I am 🧠 the capsule" },
      { slot: "constraints", sourceEntryId: "entry-2", content: "never lie" },
    ]);
    const payload: Record<string, unknown> = {
      ok: true,
      schema: PROMPT_CAPSULE_SCHEMA,
      kind: "core",
      workspace: "personal",
      team: null,
      prompt_hash: `sha256:${await sha256Hex(serialized.text)}`,
      text: serialized.text,
      sections: serialized.sections.map(s => ({ slot: s.slot, source_entry_id: s.sourceEntryId })),
      omitted_slots: serialized.omittedSlots,
      complete: serialized.complete && serialized.sections.length > 0,
      populated: serialized.sections.length > 0,
      invalid_entries: [],
      duplicate_slots: [],
      char_count: serialized.charCount,
      max_chars: serialized.maxChars,
    };
    mutate?.(payload);
    const bodyText = JSON.stringify(payload, null, 2);
    return JSON.stringify({ bodyText, etag: await strongEtag("pcv1", bodyText) });
  }

  it("clean producer shape rebuilds, astral content intact", async () => {
    const stored = parseStoredPromptCapsuleCache(await producerBlob(), "core", target);
    expect(stored).not.toBeNull();
    expect(stored!.payload.text).toContain("🧠");
    expect(stored!.payload.text).not.toContain("\uFFFD");
    expect(stored!.payload.complete).toBe(true);
    expect(stored!.payload.sections).toHaveLength(2);
  });

  it("planted oversized / lying / ghost shapes read as a miss", async () => {
    const cases: Array<(p: Record<string, unknown>) => void> = [
      p => { p.text = "x".repeat(PROMPT_CAPSULE_MAX_CHARS + 1); p.char_count = (p.text as string).length; },
      p => { p.char_count = 1; },
      p => { p.max_chars = 999_999; },
      p => { p.complete = false; },
      p => { p.populated = false; },
      p => { p.sellable = 1; },
      p => { p.sections = [{ slot: "identity", source_entry_id: "entry-1" }]; },
      p => { p.sections = [{ slot: "identity", source_entry_id: "x".repeat(300) }, { slot: "constraints", source_entry_id: "entry-2" }]; },
      p => { p.omitted_slots = ["identity"]; },
      p => { p.omitted_slots = ["not-a-slot"]; },
      p => { p.invalid_entries = [{ entry_id: "e1", reason: "because-i-said-so" }]; p.complete = false; },
      p => { p.invalid_entries = Array.from({ length: 300 }, (_, i) => ({ entry_id: `e${String(i).padStart(4, "0")}`, reason: "empty-content" })); p.complete = false; },
      p => { p.duplicate_slots = [{ slot: "identity", entry_ids: ["a", "b"] }]; p.complete = false; },
      p => { p.duplicate_slots = [{ slot: "preferences", entry_ids: ["b", "a"] }]; p.complete = false; },
      p => { p.prompt_hash = "sha256:not-hex"; },
      p => { p.workspace = "company"; },
      p => { delete p.team; },
    ];
    for (const mutate of cases) {
      expect(parseStoredPromptCapsuleCache(await producerBlob(mutate), "core", target)).toBeNull();
    }
    // Wrong kind / project / team targets never rebuild another capsule.
    const blob = await producerBlob();
    expect(parseStoredPromptCapsuleCache(blob, "project", target, "proj-1")).toBeNull();
    expect(parseStoredPromptCapsuleCache(blob, "core", { workspace: "company", team: "t1" })).toBeNull();
  });

  it("unbounded / malformed blobs read as a miss without throwing", async () => {
    expect(parseStoredPromptCapsuleCache("x".repeat(600 * 1024), "core", target)).toBeNull();
    expect(parseStoredPromptCapsuleCache("not json", "core", target)).toBeNull();
    expect(parseStoredPromptCapsuleCache('"a string"', "core", target)).toBeNull();
    expect(parseStoredPromptCapsuleCache('{"bodyText":"{}","etag":"\\"pcv1-x\\"","ghost":1}', "core", target)).toBeNull();
    const bodyText = JSON.stringify({ ok: true });
    expect(parseStoredPromptCapsuleCache(
      JSON.stringify({ bodyText, etag: await strongEtag("pcv1", bodyText) }), "core", target,
    )).toBeNull();
  });
});
