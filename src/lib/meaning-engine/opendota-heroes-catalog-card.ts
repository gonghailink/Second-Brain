// 意义引擎第一百零八门 OpenDota 英雄名录正式目录卡（CMD254·liudi-real-s6h1-1225）
// 草案证据（hundredeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=128 为返回数组
// 长度、全英雄名录口径，样本为清单前三条，非全部英雄明细；
// 样本只收 id/name/localizedName/primaryAttr/attackType/legs，
// 不收 roles；许可未核、商用不假设。
import {
  verifyOpendotaHeroesCatalogDraft,
  type OpendotaHeroesCatalogDraft,
} from './opendota-heroes-catalog-draft';
export type OpendotaHeroesCatalogCard = Omit<OpendotaHeroesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpendotaHeroesCatalogCard(v: unknown): OpendotaHeroesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('opendota-heroes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('opendota-heroes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpendotaHeroesCatalogDraft;
  const r = verifyOpendotaHeroesCatalogDraft(draft);
  if (!r.ok) throw new Error(`opendota-heroes card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'heroes full list') {
    throw new Error('opendota-heroes query scope mismatch');
  }
  if (draft.totalResults !== 128) {
    throw new Error('opendota-heroes totalResults must be 128 (returned array length, full-list scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name || !e.localizedName
      || !e.primaryAttr || !e.attackType
      || !Number.isInteger(e.legs) || e.legs < 0
      || 'roles' in e) {
      throw new Error('opendota-heroes entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('opendota-heroes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpendotaHeroesCatalogDraft };
