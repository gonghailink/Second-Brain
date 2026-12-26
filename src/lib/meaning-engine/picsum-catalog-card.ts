// 意义引擎第二百零五门 Lorem Picsum 照片目录正式目录卡
// (CMD254·liudi-real-s1m70-1225)
// 草案证据原样升级 status，三 pending 不变。
// limit=3 是查询量非全集总数，totalResults=null 不垫数，
// 样本三条非全部明细；样本只收 id/author/width/height，不收
// url/download_url 明细；许可 unchecked、商用不假设。
import {
  verifyPicsumCatalogDraft,
  type PicsumCatalogDraft,
} from './picsum-catalog-draft';
export type PicsumCatalogCard = Omit<PicsumCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['0', '1', '2'];
export function validatePicsumCatalogCard(v: unknown): PicsumCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('picsum card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('picsum card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PicsumCatalogDraft;
  const r = verifyPicsumCatalogDraft(draft);
  if (!r.ok) throw new Error(`picsum card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('picsum totalResults must stay null (limit=3 is query amount, not corpus total)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('picsum entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('url' in rec || 'download_url' in rec) {
      throw new Error('picsum entry must not carry url/download_url detail field');
    }
    if (!e.id || !e.author || typeof e.width !== 'number' || typeof e.height !== 'number') {
      throw new Error('picsum entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('picsum fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PicsumCatalogDraft };
