// 意义引擎第一百二十八门 NY Fed 参考利率正式目录卡（CMD254·liudi-real-s2j5-1225）
// 草案证据（hundredtwentyeight-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=6 为 refRates
// 数组长度 latest 口径，样本前三条非全部历史明细；SOFRAI percentRate/volume
// 诚实 null 不垫数；样本只收 type/effectiveDate/percentRate/volumeInBillions，
// 不收 percentile/target/average/index/revision 明细；许可 unchecked、商用不假设。
import {
  verifyNyfedRefRatesCatalogDraft,
  type NyfedRefRatesCatalogDraft,
} from './nyfed-ref-rates-catalog-draft';
export type NyfedRefRatesCatalogCard = Omit<NyfedRefRatesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_TYPES = ['SOFRAI', 'EFFR', 'OBFR'];
export function validateNyfedRefRatesCatalogCard(v: unknown): NyfedRefRatesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nyfed-ref-rates card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nyfed-ref-rates card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NyfedRefRatesCatalogDraft;
  const r = verifyNyfedRefRatesCatalogDraft(draft);
  if (!r.ok) throw new Error(`nyfed-ref-rates card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'rates/all/latest') {
    throw new Error('nyfed-ref-rates query scope mismatch');
  }
  if (draft.totalResults !== 6) {
    throw new Error('nyfed-ref-rates totalResults must stay 6 refRates array length');
  }
  const types = draft.entries.map((e) => e.type);
  if (JSON.stringify(types) !== JSON.stringify(EXPECTED_TYPES)) {
    throw new Error('nyfed-ref-rates entry types incomplete');
  }
  for (const e of draft.entries) {
    if (!e.type || !e.effectiveDate) {
      throw new Error('nyfed-ref-rates entry identity incomplete');
    }
    if (e.percentRate !== null && typeof e.percentRate !== 'number') {
      throw new Error('nyfed-ref-rates percentRate must be number or honest null');
    }
    if (e.volumeInBillions !== null && typeof e.volumeInBillions !== 'number') {
      throw new Error('nyfed-ref-rates volumeInBillions must be number or honest null');
    }
    for (const banned of ['percentPercentile1', 'targetRateFrom', 'targetRateTo', 'average30day', 'index', 'revisionIndicator']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nyfed-ref-rates entry must not carry ${banned}`);
      }
    }
  }
  const sofrai = draft.entries[0];
  if (sofrai.percentRate !== null || sofrai.volumeInBillions !== null) {
    throw new Error('nyfed-ref-rates SOFRAI null values must not be padded');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nyfed-ref-rates fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NyfedRefRatesCatalogDraft };
