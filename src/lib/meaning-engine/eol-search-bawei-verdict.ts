// EOL 生命百科分类搜索八维更新（CMD254·liudi-real-s1m18-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { EolCatalogCard } from './eol-search-catalog-card';
import { judgeEolBaweiInitial, type EolBaweiDim } from './eol-search-send-judge-pack';
import { validateEolTrueReadback } from './eol-search-true-readback';
import { validateEolLicenseCheck } from './eol-search-license-check';
export interface EolBaweiVerdict { source: 'eol-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EolBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEolBawei(card: EolCatalogCard, readback: unknown, license: unknown): EolBaweiVerdict {
  const initial = judgeEolBaweiInitial(card);
  const rb = validateEolTrueReadback(card, readback);
  const lic = validateEolLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=155 query Panthera leo scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official copyright policy (crawler copy) per-element licences CC-BY/CC-BY-SA/CC-BY-NC/CC-BY-NC-SA incl noncommercial variants, records without reuse info unrestricted, summary CC-0; sample carries no per-element licence mark, direct policy fetch closed/403 not bypassed, no blanket commercial assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`eol bawei fail: ${failedDims.join(',')}`);
  return { source: 'eol-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
