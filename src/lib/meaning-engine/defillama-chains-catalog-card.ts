// 意义引擎第一百八十五门 DeFiLlama 链 TVL 正式目录卡
// (CMD254·liudi-real-s6k53-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查 426 条链、样本前三非全部明细；
// 样本只收 name/tokenSymbol/chainId，不收
// tvl/gecko_id/cmcId 明细；许可 unchecked、商用不假设。
import {
  verifyDefillamaChainsCatalogDraft,
  type DefillamaChainsCatalogDraft,
} from './defillama-chains-catalog-draft';
export type DefillamaChainsCatalogCard = Omit<DefillamaChainsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['Moonbeam', 'Mantle', 'Corn'];
export function validateDefillamaChainsCatalogCard(v: unknown): DefillamaChainsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('defillama-chains card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('defillama-chains card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DefillamaChainsCatalogDraft;
  const r = verifyDefillamaChainsCatalogDraft(draft);
  if (!r.ok) throw new Error(`defillama-chains card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('defillama-chains totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('defillama-chains entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['tvl', 'gecko_id', 'cmcId']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`defillama-chains entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('defillama-chains fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DefillamaChainsCatalogDraft };
