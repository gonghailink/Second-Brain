// 四缝合体全链模拟自测（本地，2026-12-24，图纸行:备份0/4）
// 假件全注入：清单/包体/回执落点/告警/冷存，无凭证无远端。
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { runChain } from "./chain-sim.mjs";

const BODY = new TextEncoder().encode("fake-gpg-package-body-0123456789");
const SHA = createHash("sha256").update(BODY).digest("hex");
const NAME = "brain-2026-12-23.json.gpg";
const T1 = "2026-12-24T06:00:00.000Z";
const T2 = "2026-12-25T06:00:00.000Z";

function fakeBucket(corruptMeta = false) {
  const store = new Map();
  return {
    store, puts: 0,
    async head(key) { return store.get(key) ?? null; },
    async put(key, body, opts) {
      this.puts++;
      store.set(key, { body, customMetadata: corruptMeta ? { sha256: "0".repeat(64) } : opts.customMetadata });
    },
    // 无删除面：只增不删
  };
}
function deps(over = {}) {
  const d = {
    bucket: fakeBucket(),
    receipts: [], alerts: [],
    fetchManifest: async () => ({ name: NAME, bytes: BODY.length, sha256: SHA, completed: true }),
    fetchBody: async () => BODY,
    putReceipt: async (env, key, text) => { d.receipts.push({ key, text }); },
    alertFn: async (env, payload) => { d.alerts.push(payload); },
    ...over,
  };
  return d;
}
const code = async (p) => { try { await p; return null; } catch (e) { return e; } };

test("全链正常: synced_readback_ok + 回执落 + 不告警", async () => {
  const d = deps();
  const r = await runChain({}, T1, d);
  assert.equal(r.outcome, "synced_readback_ok");
  assert.equal(r.remote_key, `NexusPrime/brain-cold/${NAME}`);
  assert.equal(d.bucket.puts, 1);
  assert.equal(d.receipts.length, 1);
  assert.equal(JSON.parse(d.receipts[0].text).outcome, "synced_readback_ok");
  assert.equal(d.alerts.length, 0);
});

test("幂等: 第二轮 skipped_same_sha 不重传, 回执键不同", async () => {
  const d = deps();
  await runChain({}, T1, d);
  const r2 = await runChain({}, T2, d);
  assert.equal(r2.outcome, "skipped_same_sha");
  assert.equal(d.bucket.puts, 1);
  assert.equal(d.receipts.length, 2);
  assert.notEqual(d.receipts[0].key, d.receipts[1].key);
});

test("远端同名 sha 不一致: 停跑不覆盖 + 告警对码", async () => {
  const d = deps();
  d.bucket.store.set(`NexusPrime/brain-cold/${NAME}`, { body: BODY, customMetadata: { sha256: "f".repeat(64) } });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "remote_sha_mismatch_no_overwrite");
  assert.equal(d.bucket.puts, 0);
  assert.equal(d.receipts.length, 0);
  assert.equal(d.alerts[0].reason, "remote_sha_mismatch_no_overwrite");
});

test("清单未完成: manifest_incomplete, 不写远端不落回执", async () => {
  const d = deps({ fetchManifest: async () => ({ name: NAME, bytes: BODY.length, completed: false }) });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "manifest_incomplete");
  assert.equal(d.bucket.puts, 0);
  assert.equal(d.receipts.length, 0);
  assert.equal(d.alerts[0].kind, "backup_sync_failed");
});

test("包体字节不符: package_bytes_mismatch 写前停跑", async () => {
  const d = deps({ fetchBody: async () => BODY.slice(0, 5) });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "package_bytes_mismatch");
  assert.equal(d.bucket.puts, 0);
  assert.equal(d.receipts.length, 0);
});

test("回读 sha 不符: readback_sha_mismatch 不记成功回执", async () => {
  const d = deps({ bucket: fakeBucket(true) });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "readback_sha_mismatch");
  assert.equal(d.receipts.length, 0);
  assert.equal(d.alerts[0].reason, "readback_sha_mismatch");
});

test("回执落不了: receipt_write_failed 告警, 不假装整轮成功", async () => {
  const d = deps({ putReceipt: async () => { throw new Error("down"); } });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "receipt_write_failed");
  assert.equal(d.bucket.puts, 1); // 同步已成但回执缺失须暴露
  assert.equal(d.alerts[0].reason, "receipt_write_failed");
});

test("告警本身失败: 原始错误不被盖, alert_failed 挂 suppressed", async () => {
  const d = deps({
    fetchManifest: async () => { throw new Error("source down"); },
    alertFn: async () => { throw new Error("alert down"); },
  });
  const e = await code(runChain({}, T1, d));
  assert.equal(e.code, "manifest_unavailable");
  assert.equal(e.suppressed[0].code, "alert_failed");
});

test("缝外双闸: 坏包名/坏 sha 全链透出对码", async () => {
  const d1 = deps({ fetchManifest: async () => ({ name: "evil.txt", bytes: 1, sha256: SHA }) });
  assert.equal((await code(runChain({}, T1, d1))).code, "bad_package_name");
  const d2 = deps({ fetchManifest: async () => ({ name: NAME, bytes: BODY.length, sha256: "XYZ" }) });
  assert.equal((await code(runChain({}, T1, d2))).code, "bad_sha256");
  assert.equal(d1.bucket.puts + d2.bucket.puts, 0);
});

test("只增不删: 假冷存无删除面, 全链无删除路径", async () => {
  const d = deps();
  assert.equal(typeof d.bucket.delete, "undefined");
  await runChain({}, T1, d);
  await runChain({}, T2, d);
  assert.equal(d.bucket.store.size, 1);
});
