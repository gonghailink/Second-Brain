// 意义引擎第一百四十一门 ExchangeRate-API 汇率正式目录卡
// (CMD254·liudi-real-s2k8-1225)
// 草案证据（hundredfortyone-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。totalResults=166 为 latest/USD 响应 rates
// 键数口径（非全球币种全集），样本前三币种非全部明细；样本只收
// code/rate；许可 unchecked、商用不假设。
import {
  verifyExchangerateCatalogDraft,
  type ExchangerateCatalogDraft,
} from './exchangerate-rates-catalog-draft';
export type ExchangerateRatesCatalogCard = Omit<ExchangerateCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const EXCHANGERATE_RATES_TOTAL_RESULTS = 166;
const EXPECTED_CODES = ['USD', 'AED', 'AFN'];
export function validateExchangerateRatesCatalogCard(v: unknown): ExchangerateRatesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('exchangerate-rates card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('exchangerate-rates card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ExchangerateCatalogDraft;
  const r = verifyExchangerateCatalogDraft(draft);
  if (!r.ok) throw new Error(`exchangerate-rates card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== EXCHANGERATE_RATES_TOTAL_RESULTS) {
    throw new Error('exchangerate-rates totalResults must keep rates-count scope total');
  }
  if (!draft.totalResultsScope.includes('rates')) {
    throw new Error('exchangerate-rates totalResultsScope must label rates scope');
  }
  const codes = draft.entries.map((e) => e.code);
  if (JSON.stringify(codes) !== JSON.stringify(EXPECTED_CODES)) {
    throw new Error('exchangerate-rates entry codes incomplete');
  }
  if (draft.entries[0].rate !== 1) {
    throw new Error('exchangerate-rates base rate must be 1');
  }
  for (const e of draft.entries) {
    if (Object.keys(e).length !== 2) {
      throw new Error(`exchangerate-rates entry must not carry extra detail:${e.code}`);
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('exchangerate-rates fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ExchangerateCatalogDraft };
