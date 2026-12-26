// 意义引擎 US Treasury 八维更新（CMD254·liudi-real-s6o-1225）
// 初判 6pass/2pending(许可/真读);真读 3/3 对版+许可官方明示商用可入后
// 8pass/0pending 总判定 pass。八维 pass≠闭环:sendJudge 仍 pending 未真送达。
import { validateTreasuryCatalogCard, type TreasuryCatalogCard } from './treasury-catalog-card';
import { judgeTreasuryBaweiInitial, type TreasuryDimState } from './treasury-send-judge-pack';
import { validateTreasuryLicenseDoc, type TreasuryLicenseDoc } from './treasury-license-check';
import { validateTreasuryTrueReadback, type TreasuryTrueReadback } from './treasury-true-readback';
export function judgeTreasuryBaweiUpdated(
  card: TreasuryCatalogCard, licenseDoc?: TreasuryLicenseDoc, readbackDoc?: TreasuryTrueReadback,
) {
  validateTreasuryCatalogCard(card);
  const initial = judgeTreasuryBaweiInitial(card);
  const dims = initial.dims.map((d) => ({ ...d }));
  let commercialAll = false;
  if (licenseDoc) {
    validateTreasuryLicenseDoc(licenseDoc, card.sha256);
    commercialAll = licenseDoc.commercialAll;
    const i = dims.findIndex((d) => d.dim === '许可');
    dims[i] = {
      dim: '许可', state: 'pass',
      evidence: `官方页 ${licenseDoc.evidenceUrl} http=${licenseDoc.httpStatus} sha256=${licenseDoc.sha256} freeWithoutRestriction=${licenseDoc.freeWithoutRestriction} commercialUse=${licenseDoc.commercialUse} commercialAll=${licenseDoc.commercialAll}`,
      missing: null,
    };
  }
  if (readbackDoc) {
    if (!validateTreasuryTrueReadback(readbackDoc, card.sha256)) throw new Error('treasury readback doc invalid');
    const i = dims.findIndex((d) => d.dim === '真读');
    const ok = readbackDoc.trueReadback === 'done' && readbackDoc.checkedCount === 3
      && readbackDoc.matchCount === 3;
    dims[i] = {
      dim: '真读', state: ok ? 'pass' : 'fail',
      evidence: `per-entry filter 真抓 checked=${readbackDoc.checkedCount} match=${readbackDoc.matchCount}/3 trueReadback=${readbackDoc.trueReadback};sendJudge=pending 分开标`,
      missing: ok ? null : '待补:真读对版',
    };
  }
  const failedDims = dims.filter((d) => d.state === 'fail').map((d) => d.dim);
  const pendingDims = dims.filter((d) => d.state === 'pending').map((d) => d.dim);
  return {
    source: 'us-treasury-fiscaldata' as const, cmd: 'CMD20261225254' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as TreasuryDimState,
    pendingDims, failedDims, passCount: dims.filter((d) => d.state === 'pass').length,
    commercialAll, sendJudge: 'pending' as const, delivered: false as const, chainClosed: false as const,
    accepted: false as const, price: null,
  };
}
