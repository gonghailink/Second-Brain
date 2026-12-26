// 意义引擎第二百一十四门 Flathub 热门应用目录正式目录卡
// (CMD254·liudi-real-s2m84-1225)
// 草案证据原样升级 status，三 pending 不变。
// totalHits=3439 为接口给的热门集合总数口径，
// per_page=3 是查询量，样本前三非全部明细；
// 样本只收 appId/name/mainCategory，不收 description/icon 明细；
// 许可 unchecked、商用不假设。
import {
  verifyFlathubPopularAppsCatalogDraft,
  type FlathubPopularAppsCatalogDraft,
} from './flathub-popular-apps-catalog-draft';
export type FlathubPopularAppsCatalogCard = Omit<FlathubPopularAppsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['org.mozilla.firefox', 'org.vinegarhq.Sober', 'com.google.Chrome'];
export function validateFlathubPopularAppsCatalogCard(v: unknown): FlathubPopularAppsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('flathub-popular-apps card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('flathub-popular-apps card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FlathubPopularAppsCatalogDraft;
  const r = verifyFlathubPopularAppsCatalogDraft(draft);
  if (!r.ok) throw new Error(`flathub-popular-apps card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 3439) {
    throw new Error('flathub-popular-apps totalResults must stay 3439 (totalHits interface popular-collection total caliber, per_page=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.appId);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('flathub-popular-apps entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('description' in rec || 'icon' in rec) {
      throw new Error('flathub-popular-apps entry must not carry description/icon detail field');
    }
    if (!e.appId || !e.name || !e.mainCategory) {
      throw new Error('flathub-popular-apps entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('flathub-popular-apps fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FlathubPopularAppsCatalogDraft };
