// 意义引擎第一百二十九门 Kraken 公开行情正式目录卡（CMD254·liudi-real-s6j3-1225）
// 草案证据（hundredtwentynine-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数，
// totalResults=null 诚实不垫数，样本为 Ticker?pair=XBTUSD,ETHUSD,SOLUSD
// 查询三对，非全部交易对明细；样本只收 pair/askPrice/bidPrice/lastPrice/
// volume24h/trades24h/low24h/high24h/openPrice，不收 a/b/c 量明细与
// 今日窗明细；许可 unchecked、商用不假设。
import {
  verifyKrakenTickerCatalogDraft,
  type KrakenTickerCatalogDraft,
} from './kraken-ticker-catalog-draft';
export type KrakenTickerCatalogCard = Omit<KrakenTickerCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_PAIRS = ['SOLUSD', 'XETHZUSD', 'XXBTZUSD'];
export function validateKrakenTickerCatalogCard(v: unknown): KrakenTickerCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('kraken-ticker card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('kraken-ticker card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as KrakenTickerCatalogDraft;
  const r = verifyKrakenTickerCatalogDraft(draft);
  if (!r.ok) throw new Error(`kraken-ticker card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Ticker?pair=XBTUSD,ETHUSD,SOLUSD') {
    throw new Error('kraken-ticker query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('kraken-ticker totalResults must stay null, not padded');
  }
  const pairs = draft.entries.map((e) => e.pair);
  if (JSON.stringify(pairs) !== JSON.stringify(EXPECTED_PAIRS)) {
    throw new Error('kraken-ticker entry pairs incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['a', 'b', 'c', 'v', 'p', 't', 'l', 'h', 'o']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`kraken-ticker entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('kraken-ticker fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { KrakenTickerCatalogDraft };
