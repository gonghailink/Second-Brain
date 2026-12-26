// PeeringDB 互联网络真读回读校验（CMD254·liudi-real-s3i2-1225）
// 官方端点复抓 HTTP200 3688B sha 与目录卡全等、
// 接口未给总数 totalResults=null 不垫数未漂移；
// 前三条 id/name/asn/infoType/prefixes4/prefixes6/
// policyGeneral/status 与目录卡 match 3/3；
// 样本不收 website/social_media/looking_glass 外链明细。
import type { PeeringdbNetworksCatalogCard } from './peeringdb-networks-catalog-card';
export interface PeeringdbNetworksReadbackEntry { id: number; name: string; asn: number; infoType: string; prefixes4: number; prefixes6: number; policyGeneral: string; status: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PeeringdbNetworksTrueReadback { source: 'peeringdb-networks'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchSha256: string; trueReadback: 'done'; entries: PeeringdbNetworksReadbackEntry[]; accepted: false; price: null; }
export function validatePeeringdbNetworksTrueReadback(card: PeeringdbNetworksCatalogCard, rb: any): PeeringdbNetworksTrueReadback {
  if (!rb || rb.source !== 'peeringdb-networks' || rb.trueReadback !== 'done') throw new Error('peeringdb-networks readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('peeringdb-networks readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('peeringdb-networks readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.asn !== c.asn || e.infoType !== c.infoType || e.prefixes4 !== c.prefixes4 || e.prefixes6 !== c.prefixes6 || e.policyGeneral !== c.policyGeneral || e.status !== c.status || Object.keys(e).length !== 12 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`peeringdb-networks readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('peeringdb-networks readback accepted/price');
  return rb as PeeringdbNetworksTrueReadback;
}
