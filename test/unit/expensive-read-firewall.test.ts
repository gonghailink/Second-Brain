/**
 * Expensive-read brake firewall (registry: docs/firewall-registry/README.md).
 *
 * Every password face carries a failure brake and every write face a body
 * cap, but the authenticated full-scan reads had no brake at all:
 * GET /export runs three unbounded SELECTs (every readable entry, edge
 * and project) and GET /tags?counts=1 scans up to 5,000 rows — one member
 * token looping either burns D1 reads (the survival line) at whatever
 * rate it can reconnect, from as many IPs as it likes. The brake is
 * per-identity (keyed by userId after auth, so IP rotation does not
 * reset it) and sits ahead of the scan; identity resolution itself is
 * one indexed read, the scan is the expensive part.
 */
import { describe, it, expect } from "vitest";
import {
  checkExportBrake,
  checkTagCountsBrake,
  checkProjectCountsBrake,
  checkGraphStatsBrake,
  checkGraphDeepBrake,
  checkStatsBrake,
  checkRecalledBrake,
  checkActivityBrake,
  checkStandingBrake,
  checkChatBrake,
  checkRecallBrake,
  checkDigestBrake,
  checkGraphViewBrake,
  checkAdminBatchBrake,
  checkBriefBrake,
  checkPromptCapsuleBrake,
  checkPushTriggerBrake,
  checkReviewQueueBrake,
  checkTeamActivityBrake,
  expensiveReadDenyResponse,
  EXPORT_LIMIT_PER_MINUTE,
  TAG_COUNTS_LIMIT_PER_MINUTE,
  PROJECT_COUNTS_LIMIT_PER_MINUTE,
  GRAPH_STATS_LIMIT_PER_MINUTE,
  GRAPH_DEEP_LIMIT_PER_MINUTE,
  STATS_LIMIT_PER_MINUTE,
  RECALLED_LIMIT_PER_MINUTE,
  ACTIVITY_LIMIT_PER_MINUTE,
  STANDING_LIMIT_PER_MINUTE,
  CHAT_LIMIT_PER_MINUTE,
  RECALL_LIMIT_PER_MINUTE,
  DIGEST_LIMIT_PER_MINUTE,
  GRAPH_VIEW_LIMIT_PER_MINUTE,
  ADMIN_BATCH_LIMIT_PER_MINUTE,
  BRIEF_LIMIT_PER_MINUTE,
  PROMPT_CAPSULE_LIMIT_PER_MINUTE,
  PUSH_TRIGGER_LIMIT_PER_MINUTE,
  REVIEW_QUEUE_LIMIT_PER_MINUTE,
  TEAM_ACTIVITY_LIMIT_PER_MINUTE,
} from "../../src/lib/expensive-read-firewall";
import { MembershipRateLimiter } from "../../src/lib/membership-firewall";

describe("expensive-read brake", () => {
  it("allows EXPORT_LIMIT_PER_MINUTE exports per identity, then refuses", () => {
    const limiter = new MembershipRateLimiter(EXPORT_LIMIT_PER_MINUTE);
    for (let i = 0; i < EXPORT_LIMIT_PER_MINUTE; i++) {
      expect(checkExportBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkExportBrake("usr-a", limiter)).toBe(false);
  });

  it("keys by identity: another member's allowance is untouched", () => {
    const limiter = new MembershipRateLimiter(EXPORT_LIMIT_PER_MINUTE);
    for (let i = 0; i < EXPORT_LIMIT_PER_MINUTE; i++) checkExportBrake("usr-a", limiter);
    expect(checkExportBrake("usr-a", limiter)).toBe(false);
    expect(checkExportBrake("usr-b", limiter)).toBe(true);
  });

  it("tag-counts scan carries its own, roomier allowance", () => {
    const limiter = new MembershipRateLimiter(TAG_COUNTS_LIMIT_PER_MINUTE);
    for (let i = 0; i < TAG_COUNTS_LIMIT_PER_MINUTE; i++) {
      expect(checkTagCountsBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkTagCountsBrake("usr-a", limiter)).toBe(false);
    expect(TAG_COUNTS_LIMIT_PER_MINUTE).toBeGreaterThan(EXPORT_LIMIT_PER_MINUTE);
  });

  it("export and tag-counts buckets do not drain each other", () => {
    const exportLimiter = new MembershipRateLimiter(EXPORT_LIMIT_PER_MINUTE);
    for (let i = 0; i < EXPORT_LIMIT_PER_MINUTE; i++) checkExportBrake("usr-a", exportLimiter);
    expect(checkExportBrake("usr-a", exportLimiter)).toBe(false);
    // Default tag-counts bucket is separate state: still open.
    expect(checkTagCountsBrake("usr-a")).toBe(true);
  });

  it("project-counts scan carries its own allowance, separate from tag counts", () => {
    const limiter = new MembershipRateLimiter(PROJECT_COUNTS_LIMIT_PER_MINUTE);
    for (let i = 0; i < PROJECT_COUNTS_LIMIT_PER_MINUTE; i++) {
      expect(checkProjectCountsBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkProjectCountsBrake("usr-a", limiter)).toBe(false);
    expect(checkProjectCountsBrake("usr-b", limiter)).toBe(true);
    // Default project-counts bucket is separate from tag-counts state.
    expect(checkTagCountsBrake("usr-a")).toBe(true);
  });

  it("graph-stats histogram scan carries its own allowance, separate from counts", () => {
    const limiter = new MembershipRateLimiter(GRAPH_STATS_LIMIT_PER_MINUTE);
    for (let i = 0; i < GRAPH_STATS_LIMIT_PER_MINUTE; i++) {
      expect(checkGraphStatsBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkGraphStatsBrake("usr-a", limiter)).toBe(false);
    expect(checkGraphStatsBrake("usr-b", limiter)).toBe(true);
    // Default graph-stats bucket is separate from tag-counts state.
    expect(checkTagCountsBrake("usr-a")).toBe(true);
  });

  it("graph deep audit is braked tighter than the histogram it rides on", () => {
    const limiter = new MembershipRateLimiter(GRAPH_DEEP_LIMIT_PER_MINUTE);
    for (let i = 0; i < GRAPH_DEEP_LIMIT_PER_MINUTE; i++) {
      expect(checkGraphDeepBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkGraphDeepBrake("usr-a", limiter)).toBe(false);
    expect(checkGraphDeepBrake("usr-b", limiter)).toBe(true);
    expect(GRAPH_DEEP_LIMIT_PER_MINUTE).toBeLessThan(GRAPH_STATS_LIMIT_PER_MINUTE);
    // Default deep bucket is separate from histogram state.
    expect(checkGraphStatsBrake("usr-a")).toBe(true);
  });

  it("stats full-corpus scan carries its own allowance, separate from graph stats", () => {
    const limiter = new MembershipRateLimiter(STATS_LIMIT_PER_MINUTE);
    for (let i = 0; i < STATS_LIMIT_PER_MINUTE; i++) {
      expect(checkStatsBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkStatsBrake("usr-a", limiter)).toBe(false);
    expect(checkStatsBrake("usr-b", limiter)).toBe(true);
    // Default stats bucket is separate from graph-stats state.
    expect(checkGraphStatsBrake("usr-a")).toBe(true);
  });

  it("stats-recalled scan carries its own allowance, separate from stats", () => {
    const limiter = new MembershipRateLimiter(RECALLED_LIMIT_PER_MINUTE);
    for (let i = 0; i < RECALLED_LIMIT_PER_MINUTE; i++) {
      expect(checkRecalledBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkRecalledBrake("usr-a", limiter)).toBe(false);
    expect(checkRecalledBrake("usr-b", limiter)).toBe(true);
    // Default recalled bucket is separate from stats state.
    expect(checkStatsBrake("usr-a")).toBe(true);
  });

  it("stats-activity window scan carries its own allowance, separate from recalled", () => {
    const limiter = new MembershipRateLimiter(ACTIVITY_LIMIT_PER_MINUTE);
    for (let i = 0; i < ACTIVITY_LIMIT_PER_MINUTE; i++) {
      expect(checkActivityBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkActivityBrake("usr-a", limiter)).toBe(false);
    expect(checkActivityBrake("usr-b", limiter)).toBe(true);
    // Default activity bucket is separate from recalled state.
    expect(checkRecalledBrake("usr-a")).toBe(true);
  });

  it("standing tag scan carries its own allowance, separate from activity", () => {
    const limiter = new MembershipRateLimiter(STANDING_LIMIT_PER_MINUTE);
    for (let i = 0; i < STANDING_LIMIT_PER_MINUTE; i++) {
      expect(checkStandingBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkStandingBrake("usr-a", limiter)).toBe(false);
    expect(checkStandingBrake("usr-b", limiter)).toBe(true);
    // Default standing bucket is separate from activity state.
    expect(checkActivityBrake("usr-a")).toBe(true);
  });

  it("chat LLM inference carries its own allowance, separate from standing", () => {
    const limiter = new MembershipRateLimiter(CHAT_LIMIT_PER_MINUTE);
    for (let i = 0; i < CHAT_LIMIT_PER_MINUTE; i++) {
      expect(checkChatBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkChatBrake("usr-a", limiter)).toBe(false);
    expect(checkChatBrake("usr-b", limiter)).toBe(true);
    // Default chat bucket is separate from standing state.
    expect(checkStandingBrake("usr-a")).toBe(true);
  });

  it("recall semantic+synthesis carries its own allowance, separate from chat", () => {
    const limiter = new MembershipRateLimiter(RECALL_LIMIT_PER_MINUTE);
    for (let i = 0; i < RECALL_LIMIT_PER_MINUTE; i++) {
      expect(checkRecallBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkRecallBrake("usr-a", limiter)).toBe(false);
    expect(checkRecallBrake("usr-b", limiter)).toBe(true);
    expect(checkChatBrake("usr-a")).toBe(true);
  });

  it("digest LLM compression is braked tighter than recall, separate bucket", () => {
    const limiter = new MembershipRateLimiter(DIGEST_LIMIT_PER_MINUTE);
    for (let i = 0; i < DIGEST_LIMIT_PER_MINUTE; i++) {
      expect(checkDigestBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkDigestBrake("usr-a", limiter)).toBe(false);
    expect(checkDigestBrake("usr-b", limiter)).toBe(true);
    expect(DIGEST_LIMIT_PER_MINUTE).toBeLessThan(RECALL_LIMIT_PER_MINUTE);
    expect(checkRecallBrake("usr-a")).toBe(true);
  });

  it("graph view scan carries its own allowance, separate from graph stats", () => {
    const limiter = new MembershipRateLimiter(GRAPH_VIEW_LIMIT_PER_MINUTE);
    for (let i = 0; i < GRAPH_VIEW_LIMIT_PER_MINUTE; i++) {
      expect(checkGraphViewBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkGraphViewBrake("usr-a", limiter)).toBe(false);
    expect(checkGraphViewBrake("usr-b", limiter)).toBe(true);
    expect(checkGraphStatsBrake("usr-a")).toBe(true);
  });

  it("admin batch-AI faces share one tight bucket, separate from graph view", () => {
    const limiter = new MembershipRateLimiter(ADMIN_BATCH_LIMIT_PER_MINUTE);
    for (let i = 0; i < ADMIN_BATCH_LIMIT_PER_MINUTE; i++) {
      expect(checkAdminBatchBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkAdminBatchBrake("usr-a", limiter)).toBe(false);
    expect(checkAdminBatchBrake("usr-b", limiter)).toBe(true);
    expect(ADMIN_BATCH_LIMIT_PER_MINUTE).toBeLessThan(GRAPH_VIEW_LIMIT_PER_MINUTE);
    expect(checkGraphViewBrake("usr-a")).toBe(true);
  });

  it("MCP brief multi-query read carries its own allowance, separate from recall", () => {
    const limiter = new MembershipRateLimiter(BRIEF_LIMIT_PER_MINUTE);
    for (let i = 0; i < BRIEF_LIMIT_PER_MINUTE; i++) {
      expect(checkBriefBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkBriefBrake("usr-a", limiter)).toBe(false);
    expect(checkBriefBrake("usr-b", limiter)).toBe(true);
    expect(BRIEF_LIMIT_PER_MINUTE).toBeLessThan(RECALL_LIMIT_PER_MINUTE);
    expect(checkRecallBrake("usr-a")).toBe(true);
  });

  it("prompt capsule faces share one roomy bucket, separate from brief", () => {
    const limiter = new MembershipRateLimiter(PROMPT_CAPSULE_LIMIT_PER_MINUTE);
    for (let i = 0; i < PROMPT_CAPSULE_LIMIT_PER_MINUTE; i++) {
      expect(checkPromptCapsuleBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkPromptCapsuleBrake("usr-a", limiter)).toBe(false);
    expect(checkPromptCapsuleBrake("usr-b", limiter)).toBe(true);
    expect(PROMPT_CAPSULE_LIMIT_PER_MINUTE).toBeGreaterThan(BRIEF_LIMIT_PER_MINUTE);
    expect(checkBriefBrake("usr-a")).toBe(true);
  });

  it("admin push triggers share one tight bucket, separate from capsule", () => {
    const limiter = new MembershipRateLimiter(PUSH_TRIGGER_LIMIT_PER_MINUTE);
    for (let i = 0; i < PUSH_TRIGGER_LIMIT_PER_MINUTE; i++) {
      expect(checkPushTriggerBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkPushTriggerBrake("usr-a", limiter)).toBe(false);
    expect(checkPushTriggerBrake("usr-b", limiter)).toBe(true);
    expect(PUSH_TRIGGER_LIMIT_PER_MINUTE).toBeLessThan(PROMPT_CAPSULE_LIMIT_PER_MINUTE);
    expect(checkPromptCapsuleBrake("usr-a")).toBe(true);
  });

  it("review queues share one bucket, separate from push triggers", () => {
    const limiter = new MembershipRateLimiter(REVIEW_QUEUE_LIMIT_PER_MINUTE);
    for (let i = 0; i < REVIEW_QUEUE_LIMIT_PER_MINUTE; i++) {
      expect(checkReviewQueueBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkReviewQueueBrake("usr-a", limiter)).toBe(false);
    expect(checkReviewQueueBrake("usr-b", limiter)).toBe(true);
    expect(checkPushTriggerBrake("usr-a")).toBe(true);
  });

  it("team-activity compound scan carries its own allowance, separate from review queues", () => {
    const limiter = new MembershipRateLimiter(TEAM_ACTIVITY_LIMIT_PER_MINUTE);
    for (let i = 0; i < TEAM_ACTIVITY_LIMIT_PER_MINUTE; i++) {
      expect(checkTeamActivityBrake("usr-a", limiter)).toBe(true);
    }
    expect(checkTeamActivityBrake("usr-a", limiter)).toBe(false);
    expect(checkTeamActivityBrake("usr-b", limiter)).toBe(true);
    expect(checkReviewQueueBrake("usr-a")).toBe(true);
  });

  it("deny response is 429 private no-store, Retry-After, no CORS wildcard", async () => {
    const res = expensiveReadDenyResponse();
    expect(res.status).toBe(429);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Retry-After")).toBe("60");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(await res.json()).toEqual({ ok: false, error: "rate_limited" });
  });
});
