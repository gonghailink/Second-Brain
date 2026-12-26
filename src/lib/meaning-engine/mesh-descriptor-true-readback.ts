// MeSH 描述符目录 真读回读校验（CMD254·liudi-real-s6k86-1225）
// 复抓 id.nlm.nih.gov mesh/lookup/descriptor
// label=Diabetes&match=contains&limit=3
// HTTP200 255B，sha256 与目录卡全等无漂移，
// resource/label match 3/3。接口未给总数字段，
// refetchTotalResults=null 不垫数，limit=3 为查询量、
// lookup 口径非 MeSH 全集，不收树号/范围注明细。
import type { MeshDescriptorCatalogCard } from './mesh-descriptor-catalog-card';
export interface MeshDescriptorReadbackEntry { resource: string; label: string; httpStatus: number; match: boolean; }
export interface MeshDescriptorTrueReadback { source: 'mesh-descriptor'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MeshDescriptorReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateMeshDescriptorTrueReadback(card: MeshDescriptorCatalogCard, rb: any): MeshDescriptorTrueReadback {
  if (!rb || rb.source !== 'mesh-descriptor' || rb.trueReadback !== 'done') throw new Error('mesh-descriptor readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('mesh-descriptor readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 255 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('mesh-descriptor readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.resource !== c.resource || e.label !== c.label || Object.keys(e).length !== 4 || e.match !== true || e.httpStatus !== 200) throw new Error(`mesh-descriptor readback entry mismatch ${e.resource}`);
  });
  if (!String(rb.note).includes('lookup query scope') || !String(rb.note).includes('not whole MeSH') || !String(rb.note).includes('resource/label only') || !String(rb.note).includes('identical to catalog')) throw new Error('mesh-descriptor readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('mesh-descriptor readback accepted/price');
  return rb as MeshDescriptorTrueReadback;
}
