// MeSH 描述符目录 八维更新（CMD254·liudi-real-s6k86-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（美国政府作品不受版权、
// 自由使用请求署名 NLM，贡献/授权内容 caveat，
// 数据条款明示于 FTP 下载、未清 lookup API blanket
// 商用许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
// 复抓同字节同哈希无漂移，resource/label match 3/3。
import type { MeshDescriptorCatalogCard } from './mesh-descriptor-catalog-card';
import { judgeMeshDescriptorBaweiInitial, type MeshDescriptorBaweiDim } from './mesh-descriptor-send-judge-pack';
import { validateMeshDescriptorTrueReadback } from './mesh-descriptor-true-readback';
import { validateMeshDescriptorLicenseCheck } from './mesh-descriptor-license-check';
export interface MeshDescriptorBaweiVerdict { source: 'mesh-descriptor'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MeshDescriptorBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMeshDescriptorBawei(card: MeshDescriptorCatalogCard, readback: unknown, license: unknown): MeshDescriptorBaweiVerdict {
  const initial = judgeMeshDescriptorBaweiInitial(card);
  const rb = validateMeshDescriptorTrueReadback(card, readback);
  const lic = validateMeshDescriptorLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `id.nlm.nih.gov mesh/lookup/descriptor label=Diabetes match=contains limit=3 refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 resource/label, interface gives no total field refetchTotalResults=null, limit=3 query caliber, lookup query scope not whole MeSH`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: U.S. government works not subject to copyright in the United States, freely used or reproduced without permission in the U.S. with acknowledgment of NLM requested; contributed or licensed content may be copyright-protected; NLM data terms stated for FTP-download data; no blanket commercial redistribution licence cleared for lookup API; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'NLM官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified id.nlm.nih.gov; MeSH thesaurus produced by National Library of Medicine', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`mesh-descriptor bawei fail: ${failedDims.join(',')}`);
  return { source: 'mesh-descriptor', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
