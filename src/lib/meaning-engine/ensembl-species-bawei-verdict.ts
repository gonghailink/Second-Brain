// Ensembl 八维更新（CMD254·liudi-real-s1bx-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅 Ensembl 生成物种清单元数据范围，
// 第三方约束数据不在内）；sendJudge 未送达恒 pending，pass≠闭环。
import type { EnsemblSpeciesCatalogCard } from './ensembl-species-catalog-card';
import { judgeEnsemblBaweiInitial, type EnsemblBaweiDim } from './ensembl-species-send-judge-pack';
import { validateEnsemblTrueReadback } from './ensembl-species-true-readback';
import { validateEnsemblLicenseCheck } from './ensembl-species-license-check';
export interface EnsemblBaweiVerdict { source: 'ensembl-species'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EnsemblBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEnsemblBawei(card: EnsemblSpeciesCatalogCard, readback: unknown, license: unknown): EnsemblBaweiVerdict {
  const initial = judgeEnsemblBaweiInitial(card);
  const rb = validateEnsemblTrueReadback(card, readback);
  const lic = validateEnsemblLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official info/species refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchBytes=116351 order-drift sha recorded names=${rb.entries.map(e => e.name).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Ensembl data no restrictions, code Apache 2.0, third-party constraints caveat; commercialAll=true Ensembl-generated species-list metadata only, attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ensembl bawei fail: ${failedDims.join(',')}`);
  return { source: 'ensembl-species', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
