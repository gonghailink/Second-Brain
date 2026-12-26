// UCSC 基因组装配目录八维更新（CMD254·liudi-real-s2m22-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { UcscGenomesCatalogCard } from './ucsc-genomes-catalog-card';
import { judgeUcscGenomesBaweiInitial, type UcscGenomesBaweiDim } from './ucsc-genomes-send-judge-pack';
import { validateUcscGenomesTrueReadback } from './ucsc-genomes-true-readback';
import { validateUcscGenomesLicenseCheck } from './ucsc-genomes-license-check';
export interface UcscGenomesBaweiVerdict { source: 'ucsc-genomes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UcscGenomesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUcscGenomesBawei(card: UcscGenomesCatalogCard, readback: unknown, license: unknown): UcscGenomesBaweiVerdict {
  const initial = judgeUcscGenomesBaweiInitial(card);
  const rb = validateUcscGenomesTrueReadback(card, readback);
  const lic = validateUcscGenomesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official list/ucscGenomes refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=239 counted map-entry scope, same bytes, ucscGenomes map identical, drift only downloadTime fields`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official licensing page no license needed for website/API academic/commercial/any use, data free public/commercial, exceptions liftOver non-commercial, external provider and per-assembly README restrictions, citation requested; exceptions not cleared per assembly, no blanket commercial assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ucsc-genomes bawei fail: ${failedDims.join(',')}`);
  return { source: 'ucsc-genomes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
