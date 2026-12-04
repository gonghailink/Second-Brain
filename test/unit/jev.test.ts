import { describe, it, expect } from "vitest";
import { isMachineSource } from "../../src/jev/machine";
import { bandFor, parseJevJudgment, trustScore } from "../../src/jev/criteria";
import { isJevTagValue, jevScoreOf, jevVerdictOf, withJevVerdict } from "../../src/jev/tags";
import { isWorkerOwnedTag, stripNewReservedTags } from "../../src/tags/system";
import { heldReason, holdReasonPhrase, isHeld, NOT_HELD_SQL, withHold } from "../../src/quarantine/tags";

const OWNER = "usr-050d1afa-0941-42c5-ae45-803c1db3fa02";
const STEWARD = "usr-db02a2a6-7122-470e-92b1-009414ff66f8";
const ALADDIN = "usr-0b3d1042-f4c6-4243-8c54-b08730d09f7f";
const SENTINEL = "usr-851769fb-be9c-479d-94ed-a9b16b14eb7a";
const GW = "usr-16b22174-eeb8-46cc-b3d3-a1245fa190fa";

describe("isMachineSource (D7 stage-2 boundary)", () => {
  it("machine seats are machine under any source", () => {
    expect(isMachineSource(ALADDIN, "aladdin-engine")).toBe(true);
    expect(isMachineSource(SENTINEL, "api")).toBe(true);
    expect(isMachineSource(GW, "api")).toBe(true);
  });

  it("system rows (no actor) are machine", () => {
    expect(isMachineSource("", "system")).toBe(true);
    expect(isMachineSource(null, "api")).toBe(true);
  });

  it("machine producers are machine under the Owner's token (the aladdin-engine case)", () => {
    expect(isMachineSource(OWNER, "aladdin-engine")).toBe(true);
    expect(isMachineSource(OWNER, "aladdin-watchdog")).toBe(true);
    expect(isMachineSource(OWNER, "brain-summarizer")).toBe(true);
  });

  it("the Owner and the steward seat are human under human sources", () => {
    expect(isMachineSource(OWNER, "memos-api")).toBe(false);
    expect(isMachineSource(OWNER, "mcp")).toBe(false);
    expect(isMachineSource(OWNER, "claude")).toBe(false);
    expect(isMachineSource(STEWARD, "api")).toBe(false);
  });

  it("unknown actors and sources default to human (never held)", () => {
    expect(isMachineSource("usr-unknown-0000", "some-new-tool")).toBe(false);
    expect(isMachineSource("usr-unknown-0000", "")).toBe(false);
  });
});

describe("trustScore / bandFor (373328ad formula and bands)", () => {
  it("all-ones breakdown scores 1 and passes", () => {
    expect(trustScore({ coverage: 1, hardness: 1, consistency: 1, timeliness: 1 })).toBeCloseTo(1, 10);
    expect(bandFor(1)).toBe("pass");
  });

  it("reproduces the design doc's worked sample (hardness .88 / coverage .95 / consistency 1 / timeliness .9 → 0.93 PASS)", () => {
    const s = trustScore({ coverage: 0.95, hardness: 0.88, consistency: 1.0, timeliness: 0.90 });
    expect(s).toBeCloseTo(0.93, 2);
    expect(bandFor(s)).toBe("pass");
  });

  it("band edges: 0.85 pass, 0.60 review, below reject", () => {
    expect(bandFor(0.85)).toBe("pass");
    expect(bandFor(0.8499)).toBe("review");
    expect(bandFor(0.60)).toBe("review");
    expect(bandFor(0.5999)).toBe("reject");
  });
});

describe("parseJevJudgment", () => {
  const reply = (o: Record<string, unknown>) => JSON.stringify({
    verdict: "PASS", score: 0.9,
    breakdown: { coverage: 0.9, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
    hard_gate: "PASS", prediction_issue: false, reasons: ["ok"], risks: [],
    ...o,
  });

  it("parses a fenced reply and recomputes the score from the breakdown", () => {
    const j = parseJevJudgment("```json\n" + reply({ score: 0.5 }) + "\n```");
    expect(j.score).toBeCloseTo(0.9, 5); // the recomputation, not the model's printed 0.5
    expect(j.modelScore).toBe(0.5);
    expect(j.verdict).toBe("pass");
  });

  it("hard gate FAIL is a reject whatever the score", () => {
    const j = parseJevJudgment(reply({ hard_gate: "FAIL(未打标关键数字 100%>30%)" }));
    expect(j.verdict).toBe("reject");
  });

  it("v0.3: a prediction-only hard-gate cause rides the review track", () => {
    const j = parseJevJudgment(reply({
      hard_gate: "FAIL(预测值未打标)",
      prediction_issue: true,
      breakdown: { coverage: 0.4, hardness: 0.9, consistency: 0.9, timeliness: 0.9 },
    }));
    expect(j.verdict).toBe("review");
    expect(j.predictionIssue).toBe(true);
  });

  it("DIVERGENCE escalates to review in the in-brain gate", () => {
    const j = parseJevJudgment(reply({ verdict: "DIVERGENCE" }));
    expect(j.verdict).toBe("review");
    expect(j.divergence).toBe(true);
  });

  it("throws on a reply with no JSON object", () => {
    expect(() => parseJevJudgment("I cannot judge this.")).toThrow();
  });
});

describe("jev verdict tags", () => {
  it("round-trips verdict and score, replacing an earlier verdict", () => {
    const once = withJevVerdict(["大脑系统"], "review", 0.77);
    expect(jevVerdictOf(once)).toBe("review");
    expect(jevScoreOf(once)).toBe(77);
    const twice = withJevVerdict(once, "pass", 0.93);
    expect(jevVerdictOf(twice)).toBe("pass");
    expect(jevScoreOf(twice)).toBe(93);
    expect(twice.filter(t => t.startsWith("jev:"))).toHaveLength(2);
    expect(twice).toContain("大脑系统");
  });
});

describe("jev: reserved-tag registration", () => {
  it("recognizes only the pass's own value formats", () => {
    expect(isJevTagValue("pass")).toBe(true);
    expect(isJevTagValue("review")).toBe(true);
    expect(isJevTagValue("reject")).toBe(true);
    expect(isJevTagValue("score-0")).toBe(true);
    expect(isJevTagValue("score-100")).toBe(true);
    expect(isJevTagValue("score-101")).toBe(false);
    expect(isJevTagValue("2020")).toBe(false);
  });

  it("verdict tags are worker-owned; a caller cannot forge one, but a lookalike stays ordinary", () => {
    expect(isWorkerOwnedTag("jev:pass")).toBe(true);
    expect(isWorkerOwnedTag("jev:score-42")).toBe(true);
    expect(isWorkerOwnedTag("jev:2020")).toBe(false);
    const { kept, ignored } = stripNewReservedTags(["jev:reject", "jev:2020", "work"]);
    expect(ignored).toEqual(["jev:reject"]);
    expect(kept).toEqual(["jev:2020", "work"]);
  });
});

describe("quarantine:jev hold reason (fork patch #5 spec revision)", () => {
  it("is recognized by the hold machinery end to end", () => {
    const held = withHold(["a"], "jev");
    expect(isHeld(held)).toBe(true);
    expect(heldReason(held)).toBe("jev");
    expect(holdReasonPhrase("jev")).toBe("it failed the Jev trust verdict");
    expect(NOT_HELD_SQL).toContain("quarantine:jev");
  });
});
