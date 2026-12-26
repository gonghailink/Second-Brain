// 意义引擎第一百五十二门 Coinbase 货币目录正式目录卡
// (CMD254·liudi-real-s6k14-1225)
// 草案证据（hundredfiftytwo-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口返回 data 数组未给总数字段，
// totalResults=null 不垫数（数组 172 条为本次响应口径），样本前三条
// 非全部货币明细；样本只收 id/name/minSize，不收账户/钱包/交易明细；
// 许可 unchecked、商用不假设。
import {
  verifyCoinbaseCurrenciesCatalogDraft,
  type CoinbaseCurrenciesCatalogDraft,
} from './coinbase-currencies-catalog-draft';
export type CoinbaseCurrenciesCatalogCard = Omit<CoinbaseCurrenciesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['AED', 'AFN', 'ALL'];
export function validateCoinbaseCurrenciesCatalogCard(v: unknown): CoinbaseCurrenciesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('coinbase-currencies card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('coinbase-currencies card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CoinbaseCurrenciesCatalogDraft;
  const r = verifyCoinbaseCurrenciesCatalogDraft(draft);
  if (!r.ok) throw new Error(`coinbase-currencies card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('coinbase-currencies totalResults must stay null (interface gives no total field)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('coinbase-currencies entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['account', 'wallet', 'details']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`coinbase-currencies entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('coinbase-currencies fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CoinbaseCurrenciesCatalogDraft };
