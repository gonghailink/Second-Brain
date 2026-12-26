// 意义引擎第二百零八门 OpenAlex 作品目录正式目录卡
// (CMD254·liudi-real-s2m76-1225)
// 草案证据原样升级 status，三 pending 不变。
// meta.count=301454250 为接口给的作品总数口径，
// per-page=3 是查询量，样本前三非全部明细；
// 样本只收 id/title/publicationYear，不收 authorships/abstract 明细；
// 许可 unchecked、商用不假设。
import {
  verifyOpenalexWorksCatalogDraft,
  type OpenalexWorksCatalogDraft,
} from './openalex-works-catalog-draft';
export type OpenalexWorksCatalogCard = Omit<OpenalexWorksCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [
  'https://openalex.org/W1775749144',
  'https://openalex.org/W1979290264',
  'https://openalex.org/W2194775991',
];
export function validateOpenalexWorksCatalogCard(v: unknown): OpenalexWorksCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openalex-works card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openalex-works card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenalexWorksCatalogDraft;
  const r = verifyOpenalexWorksCatalogDraft(draft);
  if (!r.ok) throw new Error(`openalex-works card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 301454250) {
    throw new Error('openalex-works totalResults must stay 301454250 (meta.count interface works total caliber, per-page=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('openalex-works entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('authorships' in rec || 'abstract' in rec) {
      throw new Error('openalex-works entry must not carry authorships/abstract detail field');
    }
    if (!e.id || !e.title || typeof e.publicationYear !== 'number') {
      throw new Error('openalex-works entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openalex-works fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenalexWorksCatalogDraft };
