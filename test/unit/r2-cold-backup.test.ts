import { describe, expect, it } from "vitest";
import {
  R2_COLD_KEEP,
  planColdBackupPackage,
  planColdBackupRestore,
  planColdBackupRotation,
} from "../../src/lib/r2-cold-backup-core";

const SHA = "a".repeat(64);
const SHA2 = "b".repeat(64);
const SHA3 = "c".repeat(64);

describe("R2 cold backup skeleton (plan-only)", () => {
  it("package plan: deterministic encrypted key under user prefix, nothing written", () => {
    const r = planColdBackupPackage({
      userId: "usr-m1",
      createdAt: "2026-12-23T12:00:00.000Z",
      sizeBytes: 123456,
      sha256: SHA,
      encrypted: true,
    }) as any;
    expect(r).toMatchObject({
      ok: true,
      cold_store: "r2",
      bucket: "nexuscloud",
      repo: "user-usr-m1",
      keep: R2_COLD_KEEP,
      encrypted: true,
      real_backup_written: false,
      awaiting_helmsman_nod: true,
      price: null,
    });
    expect(r.key).toBe(
      `user-repos/user-usr-m1/20261223T120000Z-${SHA.slice(0, 8)}.enc`,
    );
  });

  it("package plan fail-closed: unencrypted, bad hash, bad size, bad time, bad user", () => {
    const base = {
      userId: "usr-m1",
      createdAt: "2026-12-23T12:00:00.000Z",
      sizeBytes: 10,
      sha256: SHA,
      encrypted: true,
    };
    expect(planColdBackupPackage({ ...base, encrypted: false })).toMatchObject({
      ok: false,
      reason: "encryption_required",
    });
    expect(planColdBackupPackage({ ...base, sha256: "xyz" })).toMatchObject({
      ok: false,
      reason: "invalid_sha256",
    });
    expect(planColdBackupPackage({ ...base, sizeBytes: 0 })).toMatchObject({
      ok: false,
      reason: "invalid_size",
    });
    expect(planColdBackupPackage({ ...base, sizeBytes: 1.5 })).toMatchObject({
      ok: false,
      reason: "invalid_size",
    });
    expect(planColdBackupPackage({ ...base, createdAt: "yesterday" })).toMatchObject({
      ok: false,
      reason: "invalid_created_at",
    });
    expect(planColdBackupPackage({ ...base, userId: "../etc" })).toMatchObject({
      ok: false,
      reason: "invalid_user_id",
    });
  });

  it("rotation: keep newest 2, older are prune candidates only, never auto-deleted", () => {
    const mk = (day: string, sha: string) =>
      (planColdBackupPackage({
        userId: "usr-m1",
        createdAt: `2026-12-${day}T12:00:00.000Z`,
        sizeBytes: 10,
        sha256: sha,
        encrypted: true,
      }) as any).key;
    const k1 = mk("21", SHA);
    const k2 = mk("22", SHA2);
    const k3 = mk("23", SHA3);
    const r = planColdBackupRotation({
      userId: "usr-m1",
      existingKeys: [k1, k3, k2],
    }) as any;
    expect(r).toMatchObject({
      ok: true,
      keep: 2,
      real_delete_performed: false,
      deletion_requires_approval: true,
      price: null,
    });
    expect(r.keep_keys).toEqual([k3, k2]);
    expect(r.prune_candidates).toEqual([k1]);
    // Foreign / malformed keys fail closed, never silently pruned.
    expect(
      planColdBackupRotation({
        userId: "usr-m1",
        existingKeys: ["user-repos/user-other/20261223T120000Z-aaaaaaaa.enc"],
      }),
    ).toMatchObject({ ok: false, reason: "foreign_key" });
    expect(
      planColdBackupRotation({ userId: "usr-m1", existingKeys: "nope" }),
    ).toMatchObject({ ok: false, reason: "invalid_existing_keys" });
  });

  it("restore plan: hash must match, restores beside live repo, never overwrites", () => {
    const key = `user-repos/user-usr-m1/20261223T120000Z-${SHA.slice(0, 8)}.enc`;
    const r = planColdBackupRestore({
      userId: "usr-m1",
      key,
      expectedSha256: SHA,
      actualSha256: SHA,
    }) as any;
    expect(r).toMatchObject({
      ok: true,
      cold_store: "r2",
      bucket: "nexuscloud",
      hash_verified: true,
      overwrite_live: false,
      real_restore_performed: false,
      awaiting_helmsman_nod: true,
      price: null,
    });
    expect(r.restore_target).toContain("user-usr-m1-restore-");
    expect(
      planColdBackupRestore({
        userId: "usr-m1",
        key,
        expectedSha256: SHA,
        actualSha256: SHA2,
      }),
    ).toMatchObject({ ok: false, reason: "hash_mismatch" });
    expect(
      planColdBackupRestore({
        userId: "usr-m1",
        key: "user-repos/user-other/20261223T120000Z-aaaaaaaa.enc",
        expectedSha256: SHA,
        actualSha256: SHA,
      }),
    ).toMatchObject({ ok: false, reason: "foreign_key" });
  });
});
