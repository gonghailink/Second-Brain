import { describe, expect, it } from "vitest";
import {
  decideContentReviewDecision, decideContentReviewSubmit,
  planContentReviewFace,
} from "../../src/lib/membership-content-review-face-core";
import {
  planDocTemplateApply, planDocTemplateLibraryFace,
} from "../../src/lib/membership-doc-template-library-core";
import {
  decideMarketingCopyCreate, planMarketingCopyFace,
} from "../../src/lib/membership-marketing-copy-face-core";

const gate = { price: null, sellable: 0, purchasable: false };
const dbOf = (events: any[] = []) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const member = { userId: "u1", role: "member" };
const admin = { userId: "root", role: "admin" };

describe("review/copy/template sellable hard gate", () => {
  it("content review: every decide/face shape carries the gate", async () => {
    const shapes: any[] = [
      decideContentReviewSubmit({ allowed: false }, "document", "x"),
      decideContentReviewSubmit({ allowed: true }, "video", "x"),
      decideContentReviewSubmit({ allowed: true }, "ad", " "),
      decideContentReviewSubmit({ allowed: true }, "shop", "商品页𐀀"),
      decideContentReviewDecision(member,
        { review_id: "r1", submitter_id: "u2", status: "pending" }, "approved"),
      decideContentReviewDecision(admin, { status: "pending" }, "approved"),
      decideContentReviewDecision(
        { userId: "u1", role: "admin" },
        { review_id: "r1", submitter_id: "u1", status: "pending" }, "approved"),
      decideContentReviewDecision(admin,
        { review_id: "r1", submitter_id: "u2", status: "approved" }, "approved"),
      decideContentReviewDecision(admin,
        { review_id: "r1", submitter_id: "u2", status: "pending" }, "maybe"),
      decideContentReviewDecision(admin,
        { review_id: "r1", submitter_id: "u2", status: "pending" }, "approved"),
      await planContentReviewFace(dbOf() as any, member, { allowed: true }, "u2"),
      await planContentReviewFace(dbOf() as any, member, { allowed: true }),
    ];
    for (const r of shapes) expect(r).toMatchObject(gate);
    expect(JSON.stringify(shapes)).not.toContain("�");
  });

  it("marketing copy: every decide/face shape carries the gate", async () => {
    const shapes: any[] = [
      decideMarketingCopyCreate({ allowed: false }, "product", "x"),
      decideMarketingCopyCreate({ allowed: true }, "video", "x"),
      decideMarketingCopyCreate({ allowed: true }, "ad", " "),
      decideMarketingCopyCreate({ allowed: true }, "email", "邮件稿𐀀"),
      await planMarketingCopyFace(dbOf() as any, member, { allowed: true }, "u2"),
      await planMarketingCopyFace(dbOf() as any, member, { allowed: true }),
    ];
    for (const r of shapes) expect(r).toMatchObject(gate);
    expect(JSON.stringify(shapes)).not.toContain("�");
  });

  it("doc template: face/apply shapes carry the gate", async () => {
    const shapes: any[] = [
      await planDocTemplateLibraryFace(dbOf() as any, member, "u2"),
      await planDocTemplateLibraryFace(dbOf() as any, member),
      await planDocTemplateApply(dbOf() as any, member, "ghost_template"),
      await planDocTemplateApply(dbOf() as any, member, "work_report"),
      await planDocTemplateApply(dbOf() as any, admin, "work_report"),
    ];
    for (const r of shapes) expect(r).toMatchObject(gate);
    expect(JSON.stringify(shapes)).not.toContain("�");
  });
});
