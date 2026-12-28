import { describe, expect, it } from "vitest";
import { planCreationCenterFace } from "../../src/lib/membership-creation-center-face-core";
import {
  decideLearningProgress, planLearningCenterFace,
} from "../../src/lib/membership-learning-center-face-core";
import { planMemberCenterFace } from "../../src/lib/membership-member-center-face-core";

const emptyDb = {
  prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }),
};
const gate = (r: any) => {
  expect(r.price).toBeNull();
  expect(r.sellable).toBe(0);
  expect(r.purchasable).toBe(false);
  expect(JSON.stringify(r)).not.toContain("\uFFFD");
};

describe("three centers sellable face", () => {
  it("creation/learning/member success and denied all carry hard gate", async () => {
    const session = { userId: "u1", role: "member" };
    gate(await planCreationCenterFace(emptyDb as any, session));
    gate(await planCreationCenterFace(emptyDb as any, session, "u2"));
    gate(await planLearningCenterFace(emptyDb as any, session,
      { allowed: true }));
    gate(await planLearningCenterFace(emptyDb as any, session,
      { allowed: true }, "u2"));
    const member: any = await planMemberCenterFace(emptyDb as any, session);
    gate(member);
    gate(member.upgrade);
    gate(await planMemberCenterFace(emptyDb as any, session, "u2"));
  });

  it("learning progress decide: every shape carries hard gate", () => {
    gate(decideLearningProgress({ allowed: false }, "start", "brain", "课"));
    gate(decideLearningProgress({ allowed: true }, "bogus", "brain", "课"));
    gate(decideLearningProgress({ allowed: true }, "start", "video", "课"));
    gate(decideLearningProgress({ allowed: true }, "start", "brain", " "));
    const ok: any = decideLearningProgress(
      { allowed: true }, "start", "brain", "大脑导航𐀀");
    expect(ok.ok).toBe(true);
    gate(ok);
  });
});
