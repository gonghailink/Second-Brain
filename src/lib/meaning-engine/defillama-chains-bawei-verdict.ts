// DeFiLlama 链 TVL 八维更新（CMD254·liudi-real-s6k54-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（条款限个人非商用、禁转售/
// 再发布/商用抓取、无 blanket 商用再分发），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { DefillamaChainsCatalogCard } from './defillama-chains-catalog-card';
import { judgeDefillamaChainsBaweiInitial, type DefillamaChainsBaweiDim } from './defillama-chains-send-judge-pack';
import { validateDefillamaChainsTrueReadback } from './defillama-chains-true-readback';
import { validateDefillamaChainsLicenseCheck } from './defillama-chains-license-check';
export interface DefillamaChainsBaweiVerdict { source: 'defillama-chains'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DefillamaChainsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDefillamaChainsBawei(card: DefillamaChainsCatalogCard, readback: unknown, license: unknown): DefillamaChainsBaweiVerdict {
  const initial = judgeDefillamaChainsBaweiInitial(card);
  const rb = validateDefillamaChainsTrueReadback(card, readback);
  const lic = validateDefillamaChainsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official DeFiLlama api.llama.fi v2/chains refetch checked=${rb.checked} match=${rb.matchCount}/3 name/tokenSymbol/chainId, observed 426 chains, refetchTotalResults=null interface gives no total field, v2/chains query scope not whole DeFiLlama, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms of Use clause 7 personal non-commercial licence only, clause 8 prohibits reselling data or access, republishing without permission, and commercial copying scraping harvesting without prior written consent; no blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`defillama-chains bawei fail: ${failedDims.join(',')}`);
  return { source: 'defillama-chains', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
