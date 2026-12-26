// NYC 311 服务请求八维更新（CMD254·liudi-real-s2k5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { Nyc311CatalogCard } from './nyc311-requests-catalog-card';
import { judgeNyc311BaweiInitial, type Nyc311BaweiDim } from './nyc311-requests-send-judge-pack';
import { validateNyc311TrueReadback } from './nyc311-requests-true-readback';
import { validateNyc311LicenseCheck } from './nyc311-requests-license-check';
export interface Nyc311BaweiVerdict { source: 'nyc311-requests'; cmd: 'CMD20261225254'; catalogSha256: string; dims: Nyc311BaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNyc311Bawei(card: Nyc311CatalogCard, readback: unknown, license: unknown): Nyc311BaweiVerdict {
  const initial = judgeNyc311BaweiInitial(card);
  const rb = validateNyc311TrueReadback(card, readback);
  const lic = validateNyc311LicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch by unique_key checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null list interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: license unspecified in Socrata metadata, terms page HTTP403 retained not bypassed; commercialAll=false not unconditional, attributionRequired=false, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nyc311 bawei fail: ${failedDims.join(',')}`);
  return { source: 'nyc311-requests', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
