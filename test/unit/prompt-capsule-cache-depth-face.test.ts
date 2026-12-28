import { describe, it, expect } from "vitest";
import { parseStoredPromptCapsuleCache } from "../../src/prompt-capsule/cache";
import { sha256Hex, strongEtag } from "../../src/prompt-capsule/etag";
import { serializePromptCapsule } from "../../src/prompt-capsule/serialize";
import { PROMPT_CAPSULE_SCHEMA } from "../../src/prompt-capsule/types";

// Brain227: the cache blob's three JSON.parse reads (raw, bodyText,
// rendered text) were char-capped but depth-unbounded — a corrupt KV
// value could nest brackets tens of thousands deep inside the byte
// budget and hand JSON.parse a depth bomb on every capsule read,
// though every producer shape is shallow (depth <= 4). Over-cap depth
// now reads as a cache miss before parsing; brackets inside strings
// do not count.
describe("prompt capsule cache depth face (brain227)", () => {
  const target = { workspace: "personal" as const, team: null };

  async function producerBlob(content = "I am 🧠 the capsule"): Promise<string> {
    const serialized = serializePromptCapsule("core", [
      { slot: "identity", sourceEntryId: "entry-1", content },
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
    const bodyText = JSON.stringify(payload, null, 2);
    return JSON.stringify({ bodyText, etag: await strongEtag("pcv1", bodyText) });
  }

  it("clean producer shape rebuilds, brackets inside content strings intact", async () => {
    const stored = parseStoredPromptCapsuleCache(
      await producerBlob('brackets [[[[{{{{ and \\"escaped\\" quotes ]]]]}}}}'),
      "core",
      target,
    );
    expect(stored).not.toBeNull();
    expect(stored!.payload.text).toContain("[[[[{{{{");
    expect(stored!.payload.sections).toHaveLength(2);
  });

  it("depth bombs on all three parse faces read as a miss", async () => {
    const bomb = "[".repeat(5000) + "]".repeat(5000);
    // Raw face.
    expect(parseStoredPromptCapsuleCache(bomb, "core", target)).toBeNull();
    expect(parseStoredPromptCapsuleCache(
      `{"bodyText":${JSON.stringify(bomb)},"etag":"\\"pcv1-${"0".repeat(64)}\\""}`,
      "core",
      target,
    )).toBeNull();
    // bodyText face: deep nesting hidden in an unknown field.
    const deepBody = `{"ok":true,"ghost":${bomb}}`;
    expect(parseStoredPromptCapsuleCache(
      JSON.stringify({ bodyText: deepBody, etag: await strongEtag("pcv1", deepBody) }),
      "core",
      target,
    )).toBeNull();
    // Rendered-text face: producer blob whose text is replaced by a bomb
    // (hash/etag recomputed over the plant, as a planted blob would).
    const blob = JSON.parse(await producerBlob()) as { bodyText: string };
    const payload = JSON.parse(blob.bodyText) as Record<string, unknown>;
    payload.text = bomb;
    payload.char_count = bomb.length;
    payload.prompt_hash = `sha256:${await sha256Hex(bomb)}`;
    const bodyText = JSON.stringify(payload, null, 2);
    expect(parseStoredPromptCapsuleCache(
      JSON.stringify({ bodyText, etag: await strongEtag("pcv1", bodyText) }),
      "core",
      target,
    )).toBeNull();
  });
});
