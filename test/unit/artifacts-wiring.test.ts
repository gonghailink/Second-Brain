import { describe, expect, it } from "vitest";
import {
  ARTIFACTS_FREE_OPS_PER_DAY,
  planArtifactsWiring,
  planColdBackup,
  planRepoToken,
  validateArtifactsWiringInput,
} from "../../src/lib/artifacts-wiring-core";

describe("artifacts wiring skeleton (plan-only)", () => {
  it("hybrid planes: control via gw bus, data via mother binding; nothing real created", () => {
    const r = planArtifactsWiring({ userId: "usr-m1", operation: "shallow_fork_template", opsUsedToday: 0 }) as any;
    expect(r).toMatchObject({
      ok: true,
      control_plane: "gw_bus",
      data_plane: "mother_worker_binding",
      binding: "ARTIFACTS",
      namespace: "customers",
      repo: "user-usr-m1",
      template: "templates/user-brain-template",
      ops_cost: 1,
      ops_budget_per_day: ARTIFACTS_FREE_OPS_PER_DAY,
      real_repo_created: false,
      awaiting_helmsman_nod: true,
      price: null,
      purchasable: false,
    });
  });

  it("ops budget: over free budget queues/degrades, never burns paid ops", () => {
    const r = planArtifactsWiring({ userId: "usr-m1", operation: "push", opsUsedToday: ARTIFACTS_FREE_OPS_PER_DAY }) as any;
    expect(r).toMatchObject({ ok: true, state: "queued_over_budget", paid_ops_burned: false });
    expect(planArtifactsWiring({ userId: "usr-m1", operation: "push", opsUsedToday: -1 })).toMatchObject({ ok: false });
    expect(planArtifactsWiring({ userId: "usr-m1", operation: "nuke", opsUsedToday: 0 })).toMatchObject({ ok: false, reason: "invalid_operation" });
    expect(planArtifactsWiring({ userId: "../etc", operation: "push", opsUsedToday: 0 })).toMatchObject({ ok: false, reason: "invalid_user_id" });
  });

  it("repo token: single-repo scoped, TTL clamped, CF API token never to user", () => {
    const r = planRepoToken({ userId: "usr-m1", scope: "read", ttlSeconds: 10 }) as any;
    expect(r).toMatchObject({ ok: true, repo: "user-usr-m1", scope: "read", ttl_seconds: 60, single_repo: true, cf_api_token_to_user: false, real_token_minted: false, price: null });
    const w = planRepoToken({ userId: "usr-m1", scope: "write", ttlSeconds: 999999999 }) as any;
    expect(w.ttl_seconds).toBeLessThanOrEqual(3600);
    expect(planRepoToken({ userId: "usr-m1", scope: "admin", ttlSeconds: 60 })).toMatchObject({ ok: false, reason: "invalid_scope" });
  });

  it("cold backup plan: R2 keep-2 encrypted, no telegram/github cold store", () => {
    const r = planColdBackup({ userId: "usr-m1" }) as any;
    expect(r).toMatchObject({ ok: true, cold_store: "r2", keep: 2, encrypted: true, telegram_cold: false, github_cold: false, real_backup_written: false, price: null });
    expect(r.key_prefix).toContain("user-usr-m1");
    expect(planColdBackup({ userId: "x" })).toMatchObject({ ok: false });
  });

  it("strict validator: exact keys and strict types, fail-closed", () => {
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: 0 })).toMatchObject({ ok: true, price: null });
    // extra / missing keys rejected
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: 0, price: 1 })).toMatchObject({ ok: false, reason: "exact_keys_required" });
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push" })).toMatchObject({ ok: false, reason: "exact_keys_required" });
    // non-plain shapes rejected
    for (const bad of [null, undefined, [], "push", 1, true, new Date(0)]) {
      expect(validateArtifactsWiringInput(bad)).toMatchObject({ ok: false, reason: "not_plain_object" });
    }
    // strict types: bool/string/float ops, bad operation, bad user
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: true })).toMatchObject({ ok: false, reason: "invalid_ops_used" });
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: "0" })).toMatchObject({ ok: false, reason: "invalid_ops_used" });
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: 0.5 })).toMatchObject({ ok: false, reason: "invalid_ops_used" });
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: -1 })).toMatchObject({ ok: false, reason: "invalid_ops_used" });
    expect(validateArtifactsWiringInput({ userId: "usr-m1", operation: "nuke", opsUsedToday: 0 })).toMatchObject({ ok: false, reason: "invalid_operation" });
    expect(validateArtifactsWiringInput({ userId: "../etc", operation: "push", opsUsedToday: 0 })).toMatchObject({ ok: false, reason: "invalid_user_id" });
  });
});
