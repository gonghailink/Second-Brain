// DictionaryAPI 真读回读校验（CMD254·liudi-real-s6i1-1225）
// 官方端点复抓 HTTP200 13920B sha 与目录卡全等、
// totalResults=5（返回词条数组长度、word=set 口径）未漂移；
// 前三条 word/phonetic/meaningCount/partOfSpeech/
// definitionCount（首义项释义数）/firstDefinition 与目录卡
// match 3/3；样本不收 phonetics 音频/synonyms/antonyms/
// example/sourceUrls。
import type { DictionaryApiEntriesCatalogCard } from './dictionaryapi-entries-catalog-card';
export interface DictionaryApiEntriesReadbackEntry { word: string; phonetic: string; meaningCount: number; partOfSpeech: string; definitionCount: number; firstDefinition: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DictionaryApiEntriesTrueReadback { source: 'dictionaryapi-entries'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: DictionaryApiEntriesReadbackEntry[]; accepted: false; price: null; }
export function validateDictionaryApiEntriesTrueReadback(card: DictionaryApiEntriesCatalogCard, rb: any): DictionaryApiEntriesTrueReadback {
  if (!rb || rb.source !== 'dictionaryapi-entries' || rb.trueReadback !== 'done') throw new Error('dictionaryapi-entries readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('dictionaryapi-entries readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 5 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('dictionaryapi-entries readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.word !== c.word || e.phonetic !== c.phonetic || e.meaningCount !== c.meaningCount || e.partOfSpeech !== c.partOfSpeech || e.definitionCount !== c.definitionCount || e.firstDefinition !== c.firstDefinition || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`dictionaryapi-entries readback entry mismatch ${e.word}:${e.partOfSpeech}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('dictionaryapi-entries readback accepted/price');
  return rb as DictionaryApiEntriesTrueReadback;
}
