// DataCite 真读回读校验（CMD254·liudi-real-s6bh-1225）
// 逐 DOI 官方 api.datacite.org/dois/{doi} 复抓 3/3 HTTP200，
// doi/title/publisher/publicationYear/resourceTypeGeneral/state/url
// 与目录卡全字段 match 3/3；底层数据集 rights 逐件不同
// （cc-by-nc-sa-4.0/cc-by-4.0/cc0-1.0）如实登记；
// totalResults=656047 仍为 query=climate 查询口径，非全部 DOI。
import type { DataCiteCatalogCard } from './datacite-dois-catalog-card';
export interface DataCiteReadbackEntry { doi: string; title: string; publisher: string; publicationYear: number; resourceTypeGeneral: string; state: string; url: string; rightsIdentifiers: string[]; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DataCiteTrueReadback { source: 'datacite-dois'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: DataCiteReadbackEntry[]; accepted: false; price: null; }
const RIGHTS = [['cc-by-nc-sa-4.0'], ['cc-by-4.0'], ['cc0-1.0']];
export function validateDataCiteTrueReadback(card: DataCiteCatalogCard, rb: any): DataCiteTrueReadback {
  if (!rb || rb.source !== 'datacite-dois' || rb.trueReadback !== 'done') throw new Error('datacite readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('datacite readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('datacite readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.doi !== c.doi || e.title !== c.title || e.publisher !== c.publisher || e.publicationYear !== c.publicationYear || e.resourceTypeGeneral !== c.resourceTypeGeneral || e.state !== c.state || e.url !== c.url || JSON.stringify(e.rightsIdentifiers) !== JSON.stringify(RIGHTS[i]) || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`datacite readback entry mismatch ${e.doi}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('datacite readback accepted/price');
  return rb as DataCiteTrueReadback;
}
