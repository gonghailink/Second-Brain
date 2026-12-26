// DeFiLlama 链 TVL 真读回读校验（CMD254·liudi-real-s6k54-1225）
// 复抓官方 api.llama.fi v2/chains，HTTP200 58237B，
// sha 与目录卡全等无漂移，name/tokenSymbol/chainId
// match 3/3，实查 426 条链；接口未给总数字段
// refetchTotalResults=null 不垫数，v2/chains 口径、
// 非 DeFiLlama 全集，不收 tvl/gecko_id/cmcId 明细。
import type { DefillamaChainsCatalogCard } from './defillama-chains-catalog-card';
export interface DefillamaChainsReadbackEntry { name: string; tokenSymbol: string; chainId: number | null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DefillamaChainsTrueReadback { source: 'defillama-chains'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DefillamaChainsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDefillamaChainsTrueReadback(card: DefillamaChainsCatalogCard, rb: any): DefillamaChainsTrueReadback {
  if (!rb || rb.source !== 'defillama-chains' || rb.trueReadback !== 'done') throw new Error('defillama-chains readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('defillama-chains readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 58237 || rb.refetchSha256 !== 'd6e9b95b4bc61747786bae2c4f7a4536fc8d6b21e17dc332a78089560c3e2479' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('defillama-chains readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.tokenSymbol !== c.tokenSymbol || e.chainId !== c.chainId || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`defillama-chains readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('v2/chains query scope') || !String(rb.note).includes('not whole DeFiLlama') || !String(rb.note).includes('name/tokenSymbol/chainId only')) throw new Error('defillama-chains readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('defillama-chains readback accepted/price');
  return rb as DefillamaChainsTrueReadback;
}
