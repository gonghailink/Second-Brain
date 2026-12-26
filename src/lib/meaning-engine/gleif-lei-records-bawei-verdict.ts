// GLEIF 八维更新（CMD254·liudi-real-s2bg-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅 LEI 数据 CC0 范围；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { GleifCatalogCard } from './gleif-lei-records-catalog-card';
import { judgeGleifBaweiInitial, type GleifBaweiDim } from './gleif-lei-records-send-judge-pack';
import { validateGleifTrueReadback } from './gleif-lei-records-true-readback';
import { validateGleifLicenseCheck } from './gleif-lei-records-license-check';
export interface GleifBaweiVerdict { source: 'gleif-lei-records'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GleifBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGleifBawei(card: GleifCatalogCard, readback: unknown, license: unknown): GleifBaweiVerdict {
  const initial = judgeGleifBaweiInitial(card);
  const rb = validateGleifTrueReadback(card, readback);
  const lic = validateGleifLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-LEI official refetch checked=${rb.checked} match=${rb.matchCount}/3 leis=${rb.entries.map(e => e.lei).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: LEI data provided under CC0 1.0 Universal (Open Data page + LEI Data Terms of Use), commercialAll=true LEI data scope only, no attribution obligation under CC0', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`gleif bawei fail: ${failedDims.join(',')}`);
  return { source: 'gleif-lei-records', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
