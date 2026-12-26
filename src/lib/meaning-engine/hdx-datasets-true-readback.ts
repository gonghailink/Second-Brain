// HDX 真读回读校验（CMD254·liudi-real-s1bp-1225）
// 逐 id 官方 data.humdata.org/api/3/action/package_show?id={id} 复抓 3/3
// HTTP200（45778/16719/6405B），id/name/title/licenseId/numResources/
// datasetSource 与目录卡全字段 match 3/3；totalResults=2988 仍为 count、
// package_search q=climate 查询口径，样本为第一页三条，非全部 HDX
// 数据集明细；样本不收 creator/maintainer/notes。
import type { HdxDatasetsCatalogCard } from './hdx-datasets-catalog-card';
export interface HdxReadbackEntry { id: string; name: string; title: string; licenseId: string; numResources: number; datasetSource: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HdxTrueReadback { source: 'hdx-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: HdxReadbackEntry[]; accepted: false; price: null; }
export function validateHdxTrueReadback(card: HdxDatasetsCatalogCard, rb: any): HdxTrueReadback {
  if (!rb || rb.source !== 'hdx-datasets' || rb.trueReadback !== 'done') throw new Error('hdx readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('hdx readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hdx readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.title !== c.title || e.licenseId !== c.licenseId || e.numResources !== c.numResources || e.datasetSource !== c.datasetSource || 'creator' in e || 'maintainer' in e || 'notes' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`hdx readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('hdx readback accepted/price');
  return rb as HdxTrueReadback;
}
