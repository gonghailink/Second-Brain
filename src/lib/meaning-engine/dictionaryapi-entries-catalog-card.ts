// 意义引擎第一百一十七门 DictionaryAPI 词条释义正式目录卡（CMD254·liudi-real-s6h9-1225）
// 草案证据（hundredseventeenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=5 为返回词条数组长度、
// word=set 口径，样本为前三条，非全部释义明细；
// 样本只收 word/phonetic/meaningCount/partOfSpeech/definitionCount/firstDefinition，
// 不收 phonetics 音频/synonyms/antonyms/example/sourceUrls；许可 unchecked、商用不假设。
import {
  verifyDictionaryApiEntriesCatalogDraft,
  type DictionaryApiEntriesCatalogDraft,
} from './dictionaryapi-entries-catalog-draft';
export type DictionaryApiEntriesCatalogCard = Omit<DictionaryApiEntriesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateDictionaryApiEntriesCatalogCard(v: unknown): DictionaryApiEntriesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('dictionaryapi-entries card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('dictionaryapi-entries card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DictionaryApiEntriesCatalogDraft;
  const r = verifyDictionaryApiEntriesCatalogDraft(draft);
  if (!r.ok) throw new Error(`dictionaryapi-entries card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'word=set') {
    throw new Error('dictionaryapi-entries query scope mismatch');
  }
  if (draft.totalResults !== 5) {
    throw new Error('dictionaryapi-entries totalResults must be 5 (returned entries array length, word=set scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!e.word || !e.phonetic || !e.partOfSpeech || !e.firstDefinition) {
      throw new Error('dictionaryapi-entries entry identity incomplete');
    }
    for (const banned of ['phonetics', 'synonyms', 'antonyms', 'example', 'sourceUrls']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`dictionaryapi-entries entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('dictionaryapi-entries fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DictionaryApiEntriesCatalogDraft };
