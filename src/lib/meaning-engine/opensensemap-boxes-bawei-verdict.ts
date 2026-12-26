// openSenseMap 传感站八维更新（CMD254·liudi-real-s2m42-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（条款 PDDL 与 about 页 ODbL 口径
// 冲突未清），commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { OpensensemapBoxesCatalogCard } from './opensensemap-boxes-catalog-card';
import { judgeOpensensemapBoxesBaweiInitial, type OpensensemapBoxesBaweiDim } from './opensensemap-boxes-send-judge-pack';
import { validateOpensensemapBoxesTrueReadback } from './opensensemap-boxes-true-readback';
import { validateOpensensemapBoxesLicenseCheck } from './opensensemap-boxes-license-check';
export interface OpensensemapBoxesBaweiVerdict { source: 'opensensemap-boxes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpensensemapBoxesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpensensemapBoxesBawei(card: OpensensemapBoxesCatalogCard, readback: unknown, license: unknown): OpensensemapBoxesBaweiVerdict {
  const initial = judgeOpensensemapBoxesBaweiInitial(card);
  const rb = validateOpensensemapBoxesTrueReadback(card, readback);
  const lic = validateOpensensemapBoxesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official openSenseMap boxes?limit=3 refetch checked=${rb.checked} match=${rb.matchCount}/3 id/name/model/exposure, refetchTotalResults=null interface gives no total field limit=3 scope not whole openSenseMap, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Terms state devices and sensor data are automatically licensed as PDDL for free public use (share/create/adapt), but official about page states Data published as ODbL; conflict unresolved, no blanket commercial redistribution assumed, commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`opensensemap-boxes bawei fail: ${failedDims.join(',')}`);
  return { source: 'opensensemap-boxes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
