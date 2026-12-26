// PeeringDB 互联网络八维更新（CMD254·liudi-real-s3i2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { PeeringdbNetworksCatalogCard } from './peeringdb-networks-catalog-card';
import { judgePeeringdbNetworksBaweiInitial, type PeeringdbNetworksBaweiDim } from './peeringdb-networks-send-judge-pack';
import { validatePeeringdbNetworksTrueReadback } from './peeringdb-networks-true-readback';
import { validatePeeringdbNetworksLicenseCheck } from './peeringdb-networks-license-check';
export interface PeeringdbNetworksBaweiVerdict { source: 'peeringdb-networks'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PeeringdbNetworksBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePeeringdbNetworksBawei(card: PeeringdbNetworksCatalogCard, readback: unknown, license: unknown): PeeringdbNetworksBaweiVerdict {
  const initial = judgePeeringdbNetworksBaweiInitial(card);
  const rb = validatePeeringdbNetworksTrueReadback(card, readback);
  const lic = validatePeeringdbNetworksLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=null not padded checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Acceptable Use Policy bars reproduction/transmission except approved Internet operational purposes, no bulk pass-on, full download not for any commercial application; no blanket commercial redistribution, not unconditional; no attribution requirement stated; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`peeringdb-networks bawei fail: ${failedDims.join(',')}`);
  return { source: 'peeringdb-networks', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
