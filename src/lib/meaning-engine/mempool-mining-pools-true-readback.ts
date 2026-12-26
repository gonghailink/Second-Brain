// mempool.space 矿池 真读回读校验（CMD254·liudi-real-s1m47-1225）
// 复抓官方 api/v1/mining/pools/1w，HTTP200 3072B，
// 目录卡 3073B，sha 异系活数据漂移（blockCount
// 883->882 一周区块数口径），name/slug/rank match
// 3/3，实查 15 个矿池；接口未给矿池总数字段
// refetchTotalResults=null 不垫数，1w 口径、非
// mempool.space 全集，不收 link/blockCount 明细。
import type { MempoolMiningPoolsCatalogCard } from './mempool-mining-pools-catalog-card';
export interface MempoolMiningPoolsReadbackEntry { name: string; slug: string; rank: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MempoolMiningPoolsTrueReadback { source: 'mempool-mining-pools'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MempoolMiningPoolsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateMempoolMiningPoolsTrueReadback(card: MempoolMiningPoolsCatalogCard, rb: any): MempoolMiningPoolsTrueReadback {
  if (!rb || rb.source !== 'mempool-mining-pools' || rb.trueReadback !== 'done') throw new Error('mempool-mining-pools readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('mempool-mining-pools readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 3072 || rb.refetchSha256 !== '09733ad143e14398eaecfdbce9acf9a5ad3b1fe3ed7d3782e40a6fda452ac84e' || rb.refetchSha256 === card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('mempool-mining-pools readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.slug !== c.slug || e.rank !== c.rank || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`mempool-mining-pools readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('v1/mining/pools/1w query scope') || !String(rb.note).includes('not whole mempool.space') || !String(rb.note).includes('name/slug/rank only') || !String(rb.note).includes('blockCount 883->882')) throw new Error('mempool-mining-pools readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('mempool-mining-pools readback accepted/price');
  return rb as MempoolMiningPoolsTrueReadback;
}
