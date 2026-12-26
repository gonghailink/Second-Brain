// 意义引擎第一百七十门香港天文台实时雨量正式目录卡
// (CMD254·liudi-real-s3k29-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给总数
// totalResults=null 不垫数，本次 rainfall.data 实查 18 区，
// 样本前三非全部明细；样本只收 place/unit/max/main，不收
// temperature/humidity/uvindex/warningMessage；许可 unchecked、
// 商用不假设。
import {
  verifyHkoRainfallCatalogDraft,
  type HkoRainfallCatalogDraft,
} from './hko-rainfall-catalog-draft';
export type HkoRainfallCatalogCard = Omit<HkoRainfallCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_PLACES = ['Central & Western District', 'Eastern District', 'Kwai Tsing'];
export function validateHkoRainfallCatalogCard(v: unknown): HkoRainfallCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hko-rainfall card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hko-rainfall card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HkoRainfallCatalogDraft;
  const r = verifyHkoRainfallCatalogDraft(draft);
  if (!r.ok) throw new Error(`hko-rainfall card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('hko-rainfall totalResults must stay null (no total given)');
  }
  const places = draft.entries.map((e) => e.place);
  if (JSON.stringify(places) !== JSON.stringify(EXPECTED_PLACES)) {
    throw new Error('hko-rainfall entry places incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['temperature', 'humidity', 'uvindex', 'warningMessage']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`hko-rainfall entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hko-rainfall fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HkoRainfallCatalogDraft };
