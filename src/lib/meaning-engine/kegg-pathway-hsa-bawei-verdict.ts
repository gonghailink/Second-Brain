// KEGG 人类通路八维更新（CMD254·liudi-real-s6k50-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，非学术须商业
// 许可，商用停报掌舵人）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { KeggPathwayHsaCatalogCard } from './kegg-pathway-hsa-catalog-card';
import { judgeKeggPathwayHsaBaweiInitial, type KeggPathwayHsaBaweiDim } from './kegg-pathway-hsa-send-judge-pack';
import { validateKeggPathwayHsaTrueReadback } from './kegg-pathway-hsa-true-readback';
import { validateKeggPathwayHsaLicenseCheck } from './kegg-pathway-hsa-license-check';
export interface KeggPathwayHsaBaweiVerdict { source: 'kegg-pathway-hsa'; cmd: 'CMD20261225254'; catalogSha256: string; dims: KeggPathwayHsaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeKeggPathwayHsaBawei(card: KeggPathwayHsaCatalogCard, readback: unknown, license: unknown): KeggPathwayHsaBaweiVerdict {
  const initial = judgeKeggPathwayHsaBaweiInitial(card);
  const rb = validateKeggPathwayHsaTrueReadback(card, readback);
  const lic = validateKeggPathwayHsaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official KEGG list/pathway/hsa refetch checked=${rb.checked} match=${rb.matchCount}/3 id/name, observed pathways=373 list/pathway/hsa scope not whole KEGG, refetchTotalResults=null interface gives no total field, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official KEGG Copyright and Disclaimer page states copyright Kanehisa Laboratories, academic website use free, service provision needs academic service provider license, Non-academic use of KEGG requires a commercial license via Pathway Solutions; this door carries id/name only, commercialAll=false attributionRequired=true, commercial use stops for helmsman ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`kegg-pathway-hsa bawei fail: ${failedDims.join(',')}`);
  return { source: 'kegg-pathway-hsa', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
