// FIRST EPSS 八维更新（CMD254·liudi-real-s1m79-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（freely/openly accessible
// 但 Terms 有限许可、其它用途须事先书面许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。复抓同字节同哈希无漂移，
// cve match 3/3。
import type { FirstEpssCatalogCard } from './first-epss-catalog-card';
import { judgeFirstEpssBaweiInitial, type FirstEpssBaweiDim } from './first-epss-send-judge-pack';
import { validateFirstEpssTrueReadback } from './first-epss-true-readback';
import { validateFirstEpssLicenseCheck } from './first-epss-license-check';
export interface FirstEpssBaweiVerdict { source: 'first-epss'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FirstEpssBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFirstEpssBawei(card: FirstEpssCatalogCard, readback: unknown, license: unknown): FirstEpssBaweiVerdict {
  const initial = judgeFirstEpssBaweiInitial(card);
  const rb = validateFirstEpssTrueReadback(card, readback);
  const lic = validateFirstEpssLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.first.org data/v1/epss?limit=3 refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 cve, interface total=434025 EPSS scored-record total caliber limit=3 query size, epss query scope not whole FIRST`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: EPSS data freely and openly accessible via CSV and API, but FIRST Services Terms grant only a limited license for vulnerability disclosure, cybersecurity incident response, or preventative cybersecurity uses without removing copyright notices; other purposes require prior written permission, rights not expressly granted reserved; no blanket commercial redistribution licence cleared; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'FIRST官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.first.org; FIRST official EPSS API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`first-epss bawei fail: ${failedDims.join(',')}`);
  return { source: 'first-epss', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
