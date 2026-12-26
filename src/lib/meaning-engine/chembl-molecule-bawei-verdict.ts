// ChEMBL 生物活性分子八维更新（CMD254·liudi-real-s1bh-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（EMBL-EBI 条款免费开放+期望署名，
// ChEMBL 专属许可未见声明，商用再分发不假设停报掌舵人）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ChemblCatalogCard } from './chembl-molecule-catalog-card';
import { judgeChemblBaweiInitial, type ChemblBaweiDim } from './chembl-molecule-send-judge-pack';
import { validateChemblTrueReadback } from './chembl-molecule-true-readback';
import { validateChemblLicenseCheck } from './chembl-molecule-license-check';
export interface ChemblBaweiVerdict { source: 'chembl-molecule'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ChemblBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeChemblBawei(card: ChemblCatalogCard, readback: unknown, license: unknown): ChemblBaweiVerdict {
  const initial = judgeChemblBaweiInitial(card);
  const rb = validateChemblTrueReadback(card, readback);
  const lic = validateChemblLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-molecule checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: EMBL-EBI Terms of Use freely available, no additional restriction beyond data owner, attribution expected; no ChEMBL-specific licence statement on fetched pages, commercial redistribution not assumed; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`chembl-molecule bawei fail: ${failedDims.join(',')}`);
  return { source: 'chembl-molecule', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
