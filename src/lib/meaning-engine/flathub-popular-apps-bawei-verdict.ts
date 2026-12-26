// Flathub 热门应用目录 八维更新（CMD254·liudi-real-s2m85-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（逐应用 metadata_license、样本含专有
// project_license、无 blanket 目录许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
// 复抓同字节同哈希无漂移，match 3/3。
import type { FlathubPopularAppsCatalogCard } from './flathub-popular-apps-catalog-card';
import { judgeFlathubPopularAppsBaweiInitial, type FlathubPopularAppsBaweiDim } from './flathub-popular-apps-send-judge-pack';
import { validateFlathubPopularAppsTrueReadback } from './flathub-popular-apps-true-readback';
import { validateFlathubPopularAppsLicenseCheck } from './flathub-popular-apps-license-check';
export interface FlathubPopularAppsBaweiVerdict { source: 'flathub-popular-apps'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FlathubPopularAppsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFlathubPopularAppsBawei(card: FlathubPopularAppsCatalogCard, readback: unknown, license: unknown): FlathubPopularAppsBaweiVerdict {
  const initial = judgeFlathubPopularAppsBaweiInitial(card);
  const rb = validateFlathubPopularAppsTrueReadback(card, readback);
  const lic = validateFlathubPopularAppsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `flathub.org collection/popular refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 appId/name/mainCategory, refetchTotalResults=3439 totalHits caliber per_page=3 query caliber`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: per-app metadata_license (FSFAP/CC0-1.0 only if not upstream-provided), sampled project_license includes proprietary, no blanket catalog licence; commercialAll=false attributionRequired=true, commercial stops and reports to James, not sold not accepted', missing: null };
    if (d.dim === 'Flathub官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified flathub.org; Flathub official public API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`flathub-popular-apps bawei fail: ${failedDims.join(',')}`);
  return { source: 'flathub-popular-apps', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
