// 意义引擎 GBIF 八维更新（CMD254·liudi-real-s2o-1225）
// 初判 6pass/2pending(许可/真读);真读 3/3 对版+许可逐条核清(CC BY/CC0/CC BY-NC,
// commercialAll=false 单列)后 8pass/0pending 总判定 pass。
// 八维 pass≠闭环:sendJudge 仍 pending 未真送达,商用须逐条过滤 NC 停报掌舵人。
import { validateGbifCatalogCard, type GbifCatalogCard } from './gbif-catalog-card';
import { judgeGbifBaweiInitial, type GbifDimState } from './gbif-send-judge-pack';
import { validateGbifLicenseDoc, type GbifLicenseDoc } from './gbif-license-check';
import { validateGbifTrueReadback, type GbifTrueReadback } from './gbif-true-readback';
export function judgeGbifBaweiUpdated(
  card: GbifCatalogCard, licenseDoc?: GbifLicenseDoc, readbackDoc?: GbifTrueReadback,
) {
  validateGbifCatalogCard(card);
  const initial = judgeGbifBaweiInitial(card);
  const dims = initial.dims.map((d) => ({ ...d }));
  let commercialAll = false;
  if (licenseDoc) {
    validateGbifLicenseDoc(licenseDoc, card.sha256);
    commercialAll = licenseDoc.commercialAll;
    const i = dims.findIndex((d) => d.dim === '许可');
    dims[i] = {
      dim: '许可', state: 'pass',
      evidence: `逐条=dataset许可3/3 CC BY${licenseDoc.ccByCount}/CC0${licenseDoc.cc0Count}/CC BY-NC${licenseDoc.ccByNcCount} commercial=${licenseDoc.commercialCount}/3 commercialAll=${licenseDoc.commercialAll}`,
      missing: null,
    };
  }
  if (readbackDoc) {
    if (!validateGbifTrueReadback(readbackDoc, card.sha256)) throw new Error('gbif readback doc invalid');
    const i = dims.findIndex((d) => d.dim === '真读');
    const ok = readbackDoc.trueReadback === 'done' && readbackDoc.checkedCount === 3
      && readbackDoc.matchCount === 3;
    dims[i] = {
      dim: '真读', state: ok ? 'pass' : 'fail',
      evidence: `per-occurrence-key 真抓 checked=${readbackDoc.checkedCount} match=${readbackDoc.matchCount}/3 trueReadback=${readbackDoc.trueReadback};sendJudge=pending 分开标`,
      missing: ok ? null : '待补:真读对版',
    };
  }
  const failedDims = dims.filter((d) => d.state === 'fail').map((d) => d.dim);
  const pendingDims = dims.filter((d) => d.state === 'pending').map((d) => d.dim);
  return {
    source: 'gbif-occurrence' as const, cmd: 'CMD20261225254' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as GbifDimState,
    pendingDims, failedDims, passCount: dims.filter((d) => d.state === 'pass').length,
    commercialAll, sendJudge: 'pending' as const, delivered: false as const, chainClosed: false as const,
    accepted: false as const, price: null,
  };
}
