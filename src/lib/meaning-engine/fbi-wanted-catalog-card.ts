// 意义引擎第一百九十七门 FBI Wanted 名单正式目录卡
// (CMD254·liudi-real-s6k69-1225)
// 草案证据原样升级 status，三 pending 不变。
// total=1293 为名单集合口径 totalResults=1293 明标、
// 非全部明细，本次实查返回 3 条、样本前三非全部明细；
// 样本只收 uid/title/status，不收 dates_of_birth_used/
// caution/reward_text 个人明细；许可 unchecked、商用不假设。
import {
  verifyFbiWantedCatalogDraft,
  type FbiWantedCatalogDraft,
} from './fbi-wanted-catalog-draft';
export type FbiWantedCatalogCard = Omit<FbiWantedCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [
  '712c3469993e4eb8ad706b65082b37ef',
  'a70bd3607d824eacb19f296bdfac4a1b',
  '152256ec698f455d9b77c68b081fd5fd',
];
export function validateFbiWantedCatalogCard(v: unknown): FbiWantedCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('fbi-wanted card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('fbi-wanted card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FbiWantedCatalogDraft;
  const r = verifyFbiWantedCatalogDraft(draft);
  if (!r.ok) throw new Error(`fbi-wanted card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 1293) {
    throw new Error('fbi-wanted totalResults must stay 1293 (wanted-list collection scope)');
  }
  const keys = draft.entries.map((e) => e.uid);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('fbi-wanted entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('dates_of_birth_used' in rec || 'caution' in rec || 'reward_text' in rec) {
      throw new Error('fbi-wanted entry must not carry personal detail fields');
    }
    if (!e.uid || !e.title || !e.status) {
      throw new Error('fbi-wanted uid/title/status invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('fbi-wanted fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FbiWantedCatalogDraft };
