// Wikidata 八维更新（CMD254·liudi-real-s1an-1225）：真读+机构+许可
// 补维齐，8pass/0pending verdict pass。commercialAll=true 仅本源
// 结构化数据 CC0；sendJudge 未送达恒 pending，pass≠闭环。
import type { WikidataCatalogCard } from './wikidata-catalog-card';
import { judgeWikidataBaweiInitial, type WikidataBaweiDim } from './wikidata-send-judge-pack';
import { validateWikidataTrueReadback } from './wikidata-true-readback';
import { validateWikidataLicenseCheck } from './wikidata-license-check';
export interface WikidataBaweiVerdict { source: 'wikidata'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WikidataBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWikidataBawei(card: WikidataCatalogCard, readback: unknown, license: unknown): WikidataBaweiVerdict {
  const initial = judgeWikidataBaweiInitial(card);
  const rb = validateWikidataTrueReadback(card, readback);
  const lic = validateWikidataLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-QID wbgetentities checked=${rb.checked} match=${rb.matchCount}/3 entities=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: structured data CC0 public domain, other-namespace text CC BY-SA 4.0 excluded; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`wikidata bawei fail: ${failedDims.join(',')}`);
  return { source: 'wikidata', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
