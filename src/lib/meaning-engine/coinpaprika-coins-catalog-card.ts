// 意义引擎第二百门 Coinpaprika 币目录正式目录卡
// (CMD254·liudi-real-s6k73-1225)
// 草案证据原样升级 status，三 pending 不变。
// 裸数组未给总数字段 totalResults=null 不垫数，本次实查
// 数组长 63151(抓取口径)、样本前三非全部明细；样本只收
// id/name/symbol，不收 rank/is_new/is_active/type 明细；
// 许可 unchecked、商用不假设。
import {
  verifyCoinpaprikaCoinsCatalogDraft,
  type CoinpaprikaCoinsCatalogDraft,
} from './coinpaprika-coins-catalog-draft';
export type CoinpaprikaCoinsCatalogCard = Omit<CoinpaprikaCoinsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['btc-bitcoin', 'eth-ethereum', 'usdt-tether'];
export function validateCoinpaprikaCoinsCatalogCard(v: unknown): CoinpaprikaCoinsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('coinpaprika-coins card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('coinpaprika-coins card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CoinpaprikaCoinsCatalogDraft;
  const r = verifyCoinpaprikaCoinsCatalogDraft(draft);
  if (!r.ok) throw new Error(`coinpaprika-coins card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('coinpaprika-coins totalResults must stay null (bare array, no total field)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('coinpaprika-coins entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('rank' in rec || 'is_new' in rec || 'is_active' in rec || 'type' in rec) {
      throw new Error('coinpaprika-coins entry must not carry coin detail fields');
    }
    if (!e.id || !e.name || !e.symbol) {
      throw new Error('coinpaprika-coins entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('coinpaprika-coins fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CoinpaprikaCoinsCatalogDraft };
