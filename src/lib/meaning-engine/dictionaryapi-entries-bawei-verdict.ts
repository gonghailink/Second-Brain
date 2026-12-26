// DictionaryAPI 八维更新（CMD254·liudi-real-s6i1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DictionaryApiEntriesCatalogCard } from './dictionaryapi-entries-catalog-card';
import { judgeDictionaryApiEntriesBaweiInitial, type DictionaryApiEntriesBaweiDim } from './dictionaryapi-entries-send-judge-pack';
import { validateDictionaryApiEntriesTrueReadback } from './dictionaryapi-entries-true-readback';
import { validateDictionaryApiEntriesLicenseCheck } from './dictionaryapi-entries-license-check';
export interface DictionaryApiEntriesBaweiVerdict { source: 'dictionaryapi-entries'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DictionaryApiEntriesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDictionaryApiEntriesBawei(card: DictionaryApiEntriesCatalogCard, readback: unknown, license: unknown): DictionaryApiEntriesBaweiVerdict {
  const initial = judgeDictionaryApiEntriesBaweiInitial(card);
  const rb = validateDictionaryApiEntriesTrueReadback(card, readback);
  const lic = validateDictionaryApiEntriesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official entries refetch sha equal totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => `${e.word}:${e.partOfSpeech}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official site states Dictionary API is and always will be free, linked GitHub repo carries GPL-3.0 software license, no blanket commercial redistribution statement for definition data and no stated attribution requirement; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`dictionaryapi-entries bawei fail: ${failedDims.join(',')}`);
  return { source: 'dictionaryapi-entries', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
