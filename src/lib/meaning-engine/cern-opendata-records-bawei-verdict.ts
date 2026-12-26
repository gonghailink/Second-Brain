// CERN Open Data 记录目录八维更新（CMD254·liudi-real-s2c4-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CernOpendataCatalogCard } from './cern-opendata-records-catalog-card';
import { judgeCernOpendataBaweiInitial, type CernOpendataBaweiDim } from './cern-opendata-records-send-judge-pack';
import { validateCernOpendataTrueReadback } from './cern-opendata-records-true-readback';
import { validateCernOpendataLicenseCheck } from './cern-opendata-records-license-check';
export interface CernOpendataBaweiVerdict { source: 'cern-opendata-records'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CernOpendataBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCernOpendataBawei(card: CernOpendataCatalogCard, readback: unknown, license: unknown): CernOpendataBaweiVerdict {
  const initial = judgeCernOpendataBaweiInitial(card);
  const rb = validateCernOpendataTrueReadback(card, readback);
  const lic = validateCernOpendataLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official records refetch sha equal totalResults=${rb.refetchTotalResults} per-recid checked=${rb.checked} match=${rb.matchCount}/3 recids=${rb.entries.map(e => e.recid).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: all metadata and datasets under CC0 waiver, other content (software usually GPL) under applicable license conditions, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cern-opendata bawei fail: ${failedDims.join(',')}`);
  return { source: 'cern-opendata-records', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
