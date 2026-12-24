import { describe, expect, it } from "vitest";
import {
  CHAT_INPUT_LIMITS,
  CHAT_INPUT_SUBMIT_MODES,
  currentChatInputClaim,
  planCockpitChatInput,
  validateChatDraft,
  validateChatInputClaim,
} from "../../src/lib/cockpit-chat-input-core";

describe("cockpit chat input strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateChatInputClaim(currentChatInputClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentChatInputClaim().accepted).toBe(false);
    expect(currentChatInputClaim().price).toBeNull();
    expect(currentChatInputClaim().matrix_plus_visible).toBe(true);
  });

  it("boundary values pass", () => {
    const base = currentChatInputClaim();
    for (const patch of [
      { max_chars: CHAT_INPUT_LIMITS.max_chars_min },
      { max_chars: CHAT_INPUT_LIMITS.max_chars_max },
      { rows: 1 }, { rows: 8 },
      { enabled: false }, { matrix_plus_visible: false },
      ...CHAT_INPUT_SUBMIT_MODES.map((submit_mode) => ({ submit_mode })),
    ]) {
      expect(validateChatInputClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentChatInputClaim();
    for (const patch of [
      { max_chars: 0 }, { max_chars: 8001 }, { max_chars: 1.5 },
      { max_chars: "4000" }, { max_chars: true }, { max_chars: NaN },
      { max_chars: Infinity },
      { rows: 0 }, { rows: 9 }, { rows: 2.5 }, { rows: "1" },
      { rows: null }, { rows: false },
    ]) {
      expect(validateChatInputClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean flags and non-allowlist submit_mode", () => {
    const base = currentChatInputClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateChatInputClaim({ ...base, enabled: bad }).ok)
        .toBe(false);
      expect(validateChatInputClaim(
        { ...base, matrix_plus_visible: bad }).ok).toBe(false);
    }
    for (const bad of ["shift-enter", "ENTER", "", 1, null]) {
      expect(validateChatInputClaim({ ...base, submit_mode: bad }).ok)
        .toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentChatInputClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateChatInputClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentChatInputClaim() };
    const missing = { ...base };
    delete missing.max_chars;
    expect(validateChatInputClaim(missing).ok).toBe(false);
    expect(validateChatInputClaim({ ...base, presented: false }).ok)
      .toBe(false);
    expect(validateChatInputClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateChatInputClaim(homo).ok).toBe(false);
    expect(validateChatInputClaim({ ...base, "rows​": 1 }).ok).toBe(false);
    expect(validateChatInputClaim({ ...base, "ｒows": 1 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "input", true, [],
      [currentChatInputClaim()]]) {
      const v = validateChatInputClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("draft: valid counts code points; empty/overlong/disabled rejected", () => {
    const claim = currentChatInputClaim();
    const ok = validateChatDraft(claim, "兄弟你好🙂");
    expect(ok.ok).toBe(true);
    expect(ok.char_count).toBe(5);
    expect(ok.remaining).toBe(claim.max_chars - 5);
    expect(validateChatDraft(claim, "").reason).toBe("draft-empty");
    expect(validateChatDraft(claim, "  \n ").reason).toBe("draft-empty");
    const small = { ...claim, max_chars: 3 };
    expect(validateChatDraft(small, "四个字啊").reason)
      .toBe("draft-too-long");
    expect(validateChatDraft(small, "三个字").ok).toBe(true);
    expect(validateChatDraft({ ...claim, enabled: false }, "hi").reason)
      .toBe("input-disabled");
    expect(validateChatDraft(claim, 42).reason).toBe("text-not-string");
    expect(validateChatDraft({ ...claim, max_chars: 9 }, "hi").ok).toBe(true);
    expect(validateChatDraft({ ...claim, price: 1 }, "hi").reason)
      .toBe("claim-invalid");
    expect(validateChatDraft(null, "hi").ok).toBe(false);
  });

  it("plan strict: defaults, bad opts rejected", () => {
    const plan = planCockpitChatInput();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.submit_mode).toBe("enter");
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
    }
    const custom = planCockpitChatInput(
      { maxChars: 2000, rows: 3, submitMode: "ctrl-enter" });
    expect(custom.ok).toBe(true);
    if (custom.ok) expect(custom.claim.max_chars).toBe(2000);
    for (const bad of [
      { maxChars: 0 }, { maxChars: 99999 }, { rows: 9 },
      { submitMode: "shift-enter" }, { enabled: "yes" },
      { matrixPlusVisible: 1 }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitChatInput(bad).ok).toBe(false);
    }
    expect(planCockpitChatInput(null as never).ok).toBe(false);
  });
});
