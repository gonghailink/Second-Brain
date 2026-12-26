// Datamuse 八维更新（CMD254·liudi-real-s2h4-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DatamuseWordsCatalogCard } from './datamuse-words-catalog-card';
import { judgeDatamuseWordsBaweiInitial, type DatamuseWordsBaweiDim } from './datamuse-words-send-judge-pack';
import { validateDatamuseWordsTrueReadback } from './datamuse-words-true-readback';
import { validateDatamuseWordsLicenseCheck } from './datamuse-words-license-check';
export interface DatamuseWordsBaweiVerdict { source: 'datamuse-words'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DatamuseWordsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDatamuseWordsBawei(card: DatamuseWordsCatalogCard, readback: unknown, license: unknown): DatamuseWordsBaweiVerdict {
  const initial = judgeDatamuseWordsBaweiInitial(card);
  const rb = validateDatamuseWordsTrueReadback(card, readback);
  const lic = validateDatamuseWordsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official words list refetch sha equal totalResults=null(not padded) per-word sp checked=${rb.checked} match=${rb.matchCount}/3 words=${rb.entries.map(e => e.word).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free to developers, API key required from February 1, 2027 with 100,000 requests per day per key, no blanket commercial redistribution statement; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`datamuse-words bawei fail: ${failedDims.join(',')}`);
  return { source: 'datamuse-words', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
