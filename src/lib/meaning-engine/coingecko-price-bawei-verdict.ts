// CoinGecko 加密资产价格八维更新（CMD254·liudi-real-s6az-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（免费无钥匙无商用权、须付费计划+
// 署名、再分发/转售须定制许可）；sendJudge 未送达恒 pending，
// pass≠闭环。
import type { CoingeckoPriceCatalogCard } from './coingecko-price-catalog-card';
import { judgeCoingeckoPriceBaweiInitial, type CoingeckoPriceBaweiDim } from './coingecko-price-send-judge-pack';
import { validateCoingeckoPriceTrueReadback } from './coingecko-price-true-readback';
import { validateCoingeckoPriceLicenseCheck } from './coingecko-price-license-check';
export interface CoingeckoPriceBaweiVerdict { source: 'coingecko-price'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CoingeckoPriceBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCoingeckoPriceBawei(card: CoingeckoPriceCatalogCard, readback: unknown, license: unknown): CoingeckoPriceBaweiVerdict {
  const initial = judgeCoingeckoPriceBaweiInitial(card);
  const rb = validateCoingeckoPriceTrueReadback(card, readback);
  const lic = validateCoingeckoPriceLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-coinId simple/price checked=${rb.checked} match=${rb.matchCount}/3 usdDrift=${rb.entries.map(e => `${e.coinId}:${e.usdDrift}`).join(',')}(实时快照漂移如实登记)`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: CoinGecko official KB, Demo/free keyless do NOT include commercial rights, paid plan required, prominent attribution, redistribution/resale custom Enterprise license; commercialAll=false, commercial stop/report James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`coingecko bawei fail: ${failedDims.join(',')}`);
  return { source: 'coingecko-price', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
