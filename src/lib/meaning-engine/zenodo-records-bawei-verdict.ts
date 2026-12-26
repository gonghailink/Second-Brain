// Zenodo 八维更新（CMD254·liudi-real-s1c1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（逐记录许可为准）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ZenodoRecordsCatalogCard } from './zenodo-records-catalog-card';
import { judgeZenodoBaweiInitial, type ZenodoBaweiDim } from './zenodo-records-send-judge-pack';
import { validateZenodoTrueReadback } from './zenodo-records-true-readback';
import { validateZenodoLicenseCheck } from './zenodo-records-license-check';
export interface ZenodoBaweiVerdict { source: 'zenodo-records'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ZenodoBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeZenodoBawei(card: ZenodoRecordsCatalogCard, readback: unknown, license: unknown): ZenodoBaweiVerdict {
  const initial = judgeZenodoBaweiInitial(card);
  const rb = validateZenodoTrueReadback(card, readback);
  const lic = validateZenodoLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-record refetch checked=${rb.checked} match=${rb.matchCount}/3 list total drift 126095->${rb.refetchTotalResults} ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms v1.3 respect applicable license conditions, per-record license governs (samples cc-by-4.0); commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`zenodo bawei fail: ${failedDims.join(',')}`);
  return { source: 'zenodo-records', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
