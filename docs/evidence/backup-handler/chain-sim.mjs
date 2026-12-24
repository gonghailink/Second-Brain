// 四缝合体全链模拟（本地集成，2026-12-24，图纸行:备份0/4）
// 状态：只本地，未部署、未接 cron、未登记凭证、未连远端，price=null。
// 把 handler.pseudo.js 的流程原样接上四缝本地实现（manifest/body/
// receipt/alert），来源与落点全注入假件，证明四缝合起来跑得通、
// 错误码在全链不串味。真实来源面/落点面/告警面/冷存仍未接，
// 本文件不冒充证#1 已过，四证仍 0/4。
import { SyncError, guardWithAlert } from "./alert-seam.mjs";
import { readLatestPackageManifest } from "./manifest-seam.mjs";
import { readPackageBody } from "./body-seam.mjs";
import { writeReceipt, COLD_PREFIX } from "./receipt-seam.mjs";

function assertPackageName(name) {
  if (!/^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/.test(name)) {
    throw new SyncError("bad_package_name");
  }
}
function assertSha256(sha) {
  if (!/^[0-9a-f]{64}$/.test(sha)) throw new SyncError("bad_sha256");
}

// deps 注入面：fetchManifest/fetchBody/putReceipt/alertFn + bucket
// （head/put 两法，无删除面）。env 只透传，不取凭证值。
export async function runChain(env, startedAt, deps) {
  return guardWithAlert(env, startedAt, async () => {
    const latest = await readLatestPackageManifest(env, deps.fetchManifest);
    assertPackageName(latest.name);
    assertSha256(latest.sha256);
    const key = COLD_PREFIX + latest.name;

    const existing = await deps.bucket.head(key);
    let outcome;
    if (existing) {
      if ((existing.customMetadata?.sha256 ?? null) === latest.sha256) {
        outcome = "skipped_same_sha";
      } else {
        throw new SyncError("remote_sha_mismatch_no_overwrite");
      }
    } else {
      const body = await readPackageBody(env, latest.name, latest.bytes, deps.fetchBody);
      await deps.bucket.put(key, body, { customMetadata: { sha256: latest.sha256 } });
      const readback = await deps.bucket.head(key);
      if (!readback || readback.customMetadata?.sha256 !== latest.sha256) {
        throw new SyncError("readback_sha_mismatch");
      }
      outcome = "synced_readback_ok";
    }

    const receipt = {
      started_at: startedAt,
      package_name: latest.name,
      bytes: latest.bytes,
      sha256: latest.sha256,
      remote_key: key,
      outcome,
    };
    await writeReceipt(env, receipt, deps.putReceipt);
    return receipt;
  }, deps.alertFn);
}
