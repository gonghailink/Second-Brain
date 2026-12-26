// data.gouv.fr 法国开放数据目录真读回读校验（CMD254·liudi-real-s1m26-1225）
// 复抓官方 API datasets/?page_size=3，HTTP200 22249B，sha 与
// 目录卡全等无漂移；身份 id/title/slug/createdAt/lastModified
// match 3/3。接口 total=78317 明标数据集目录查询口径，样本前三
// 非全部明细，不收 description/contact_points/resources/organization。
import type { DataGouvFrDatasetsCatalogCard } from './datagouvfr-datasets-catalog-card';
export interface DataGouvFrDatasetsReadbackEntry { id: string; title: string; slug: string; createdAt: string; lastModified: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DataGouvFrDatasetsTrueReadback { source: 'datagouvfr-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 78317; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DataGouvFrDatasetsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDataGouvFrDatasetsTrueReadback(card: DataGouvFrDatasetsCatalogCard, rb: any): DataGouvFrDatasetsTrueReadback {
  if (!rb || rb.source !== 'datagouvfr-datasets' || rb.trueReadback !== 'done') throw new Error('datagouvfr-datasets readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('datagouvfr-datasets readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 78317 || rb.refetchBytes !== 22249 || rb.refetchSha256 !== 'e47cf41fa906037de006534c0dfc89f2f43fe73a1ea4db58a6349de05025ad1c' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('datagouvfr-datasets readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.slug !== c.slug || e.createdAt !== c.createdAt || e.lastModified !== c.lastModified || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`datagouvfr-datasets readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('total=78317') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not all detailed')) throw new Error('datagouvfr-datasets readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('datagouvfr-datasets readback accepted/price');
  return rb as DataGouvFrDatasetsTrueReadback;
}
