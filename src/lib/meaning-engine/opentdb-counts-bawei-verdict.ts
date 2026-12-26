// Open Trivia DB 全局计数八维更新（CMD254·liudi-real-s6j8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenTdbCountsCatalogCard } from './opentdb-counts-catalog-card';
import { judgeOpenTdbCountsBaweiInitial, type OpenTdbCountsBaweiDim } from './opentdb-counts-send-judge-pack';
import { validateOpenTdbCountsTrueReadback } from './opentdb-counts-true-readback';
import { validateOpenTdbCountsLicenseCheck } from './opentdb-counts-license-check';
export interface OpenTdbCountsBaweiVerdict { source: 'opentdb-counts'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenTdbCountsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenTdbCountsBawei(card: OpenTdbCountsCatalogCard, readback: unknown, license: unknown): OpenTdbCountsBaweiVerdict {
  const initial = judgeOpenTdbCountsBaweiInitial(card);
  const rb = validateOpenTdbCountsTrueReadback(card, readback);
  const lic = validateOpenTdbCountsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=${rb.refetchTotalResults} global-count scope checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.categoryId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: all API data under CC BY-SA 4.0 International, attribution + share-alike conditional, not unconditional; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`opentdb-counts bawei fail: ${failedDims.join(',')}`);
  return { source: 'opentdb-counts', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
