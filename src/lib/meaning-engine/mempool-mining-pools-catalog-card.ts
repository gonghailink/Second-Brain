// 意义引擎第一百八十六门 mempool.space 矿池 正式目录卡
// (CMD254·liudi-real-s1m46-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给矿池总数字段 totalResults=null 不垫数，
// 本次实查返回 15 个矿池(blockCount=883 为一周
// 区块数口径、非矿池总数)、样本前三非全部明细；
// 样本只收 name/slug/rank，不收 link/blockCount/
// avgMatchRate/avgFeeDelta 明细；许可 unchecked、商用不假设。
import {
  verifyMempoolMiningPoolsCatalogDraft,
  type MempoolMiningPoolsCatalogDraft,
} from './mempool-mining-pools-catalog-draft';
export type MempoolMiningPoolsCatalogCard = Omit<MempoolMiningPoolsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['foundryusa', 'antpool', 'f2pool'];
export function validateMempoolMiningPoolsCatalogCard(v: unknown): MempoolMiningPoolsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('mempool-mining-pools card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('mempool-mining-pools card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MempoolMiningPoolsCatalogDraft;
  const r = verifyMempoolMiningPoolsCatalogDraft(draft);
  if (!r.ok) throw new Error(`mempool-mining-pools card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('mempool-mining-pools totalResults must stay null (interface gives no pool-total field)');
  }
  const keys = draft.entries.map((e) => e.slug);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('mempool-mining-pools entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['link', 'blockCount', 'avgMatchRate', 'avgFeeDelta']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`mempool-mining-pools entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('mempool-mining-pools fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MempoolMiningPoolsCatalogDraft };
