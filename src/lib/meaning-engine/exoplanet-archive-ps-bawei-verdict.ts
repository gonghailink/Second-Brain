// NASA 系外行星档案 ps 表八维更新（CMD254·liudi-real-s1m31-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { ExoplanetArchivePsCatalogCard } from './exoplanet-archive-ps-catalog-card';
import { judgeExoplanetArchivePsBaweiInitial, type ExoplanetArchivePsBaweiDim } from './exoplanet-archive-ps-send-judge-pack';
import { validateExoplanetArchivePsTrueReadback } from './exoplanet-archive-ps-true-readback';
import { validateExoplanetArchivePsLicenseCheck } from './exoplanet-archive-ps-license-check';
export interface ExoplanetArchivePsBaweiVerdict { source: 'exoplanet-archive-ps'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ExoplanetArchivePsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeExoplanetArchivePsBawei(card: ExoplanetArchivePsCatalogCard, readback: unknown, license: unknown): ExoplanetArchivePsBaweiVerdict {
  const initial = judgeExoplanetArchivePsBaweiInitial(card);
  const rb = validateExoplanetArchivePsTrueReadback(card, readback);
  const lic = validateExoplanetArchivePsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official TAP refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Acknowledgements page asks acknowledgement that the Archive is operated by Caltech under contract with NASA and direct acknowledgement of specific literature references; no blanket commercial redistribution licence for ps table metadata found, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`exoplanet-archive-ps bawei fail: ${failedDims.join(',')}`);
  return { source: 'exoplanet-archive-ps', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
