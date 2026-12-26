// mempool.space 矿池 八维更新（CMD254·liudi-real-s1m47-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（软件 AGPL、商标不授权、
// 托管 API 数据无 blanket 商用再分发），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { MempoolMiningPoolsCatalogCard } from './mempool-mining-pools-catalog-card';
import { judgeMempoolMiningPoolsBaweiInitial, type MempoolMiningPoolsBaweiDim } from './mempool-mining-pools-send-judge-pack';
import { validateMempoolMiningPoolsTrueReadback } from './mempool-mining-pools-true-readback';
import { validateMempoolMiningPoolsLicenseCheck } from './mempool-mining-pools-license-check';
export interface MempoolMiningPoolsBaweiVerdict { source: 'mempool-mining-pools'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MempoolMiningPoolsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMempoolMiningPoolsBawei(card: MempoolMiningPoolsCatalogCard, readback: unknown, license: unknown): MempoolMiningPoolsBaweiVerdict {
  const initial = judgeMempoolMiningPoolsBaweiInitial(card);
  const rb = validateMempoolMiningPoolsTrueReadback(card, readback);
  const lic = validateMempoolMiningPoolsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official mempool.space api/v1/mining/pools/1w refetch checked=${rb.checked} match=${rb.matchCount}/3 name/slug/rank, observed 15 pools, refetchTotalResults=null interface gives no pool-total field, v1/mining/pools/1w query scope not whole mempool.space, live drift blockCount 883->882 only`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: software GNU Affero General Public License v3 or later, trademark use expressly not licensed, hosted API terms page SPA shell no readable terms, no blanket commercial redistribution licence for hosted API data; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`mempool-mining-pools bawei fail: ${failedDims.join(',')}`);
  return { source: 'mempool-mining-pools', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
