// 意义引擎第四十三门 CoinGecko 加密资产价格正式目录卡（CMD254·liudi-real-s6ay-1225）
// 草案证据（fortythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应不回总数，totalResults=null
// 不垫数，非全部加密资产；价格为抓取时刻快照，非投资建议；许可未核，商用不假设。
import {
  verifyCoingeckoPriceCatalogDraft,
  type CoingeckoPriceCatalogDraft,
} from './coingecko-price-catalog-draft';
export type CoingeckoPriceCatalogCard = Omit<CoingeckoPriceCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateCoingeckoPriceCatalogCard(v: unknown): CoingeckoPriceCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('coingecko-price card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('coingecko-price card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CoingeckoPriceCatalogDraft;
  const r = verifyCoingeckoPriceCatalogDraft(draft);
  if (!r.ok) throw new Error(`coingecko-price card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'simple/price ids=bitcoin,ethereum,solana vs_currencies=usd') {
    throw new Error('coingecko-price query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('coingecko-price totalResults must be null');
  }
  for (const e of draft.entries) {
    if (!/^[a-z0-9-]+$/.test(e.coinId) || !(e.usd > 0)
      || !(e.usdMarketCap > 0) || !(e.usd24hVol > 0)
      || !Number.isFinite(e.usd24hChange)
      || !Number.isInteger(e.lastUpdatedAt) || e.lastUpdatedAt <= 0) {
      throw new Error('coingecko-price entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('coingecko-price fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CoingeckoPriceCatalogDraft };
