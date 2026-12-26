// 意义引擎第七门 US Treasury Fiscal Data 正式目录卡（CMD254·liudi-real-s6n-1225）
// 草案证据（seventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=19154 为
// rates_of_exchange 全表 total-count，样本 3 条为 sort=-record_date 首 3。
import {
  verifyTreasuryCatalogDraft, TREASURY_ENDPOINT,
  type TreasuryCatalogDraft,
} from './treasury-catalog-draft';
export type TreasuryCatalogCard = Omit<TreasuryCatalogDraft, 'status' | 'cmd'> & {
  status: 'catalog-registered-not-sent';
  cmd: 'CMD20261225254';
};
export function validateTreasuryCatalogCard(v: unknown): TreasuryCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('treasury card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('treasury card status invalid');
  }
  if (c.cmd !== 'CMD20261225254') throw new Error('treasury card cmd invalid');
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/汇率日期），仅 status/cmd 换回草案值。
  const draft = { ...c, status: 'draft-not-sent', cmd: 'CMD20261225252' } as unknown as TreasuryCatalogDraft;
  const r = verifyTreasuryCatalogDraft(draft);
  if (!r.ok) throw new Error(`treasury card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：recordDate 降序（sort=-record_date 官方序）、
  // id 与 country-currency 一致、effectiveDate 不晚于 recordDate。
  for (let i = 1; i < draft.entries.length; i++) {
    if (draft.entries[i].recordDate > draft.entries[i - 1].recordDate) {
      throw new Error('treasury recordDate order violated');
    }
  }
  for (const e of draft.entries) {
    if (e.id !== `${e.country}-${e.currency}`) {
      throw new Error(`treasury id mismatch: ${e.id}`);
    }
    if (e.effectiveDate > e.recordDate) {
      throw new Error(`treasury effectiveDate after recordDate: ${e.id}`);
    }
  }
  if (draft.endpoint !== TREASURY_ENDPOINT) throw new Error('treasury endpoint mismatch');
  return { ...draft, status: 'catalog-registered-not-sent', cmd: 'CMD20261225254' };
}
export type { TreasuryCatalogDraft };
