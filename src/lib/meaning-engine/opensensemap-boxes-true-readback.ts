// openSenseMap 传感站真读回读校验（CMD254·liudi-real-s2m42-1225）
// 复抓官方 boxes?limit=3，HTTP200 1182B，sha 与目录卡
// 全等无漂移，id/name/model/exposure match 3/3；
// 接口未给总数字段 refetchTotalResults=null 不垫数，
// 实查返回 3 站 limit=3 口径、非 openSenseMap 全集，
// 样本前三非全部明细，不收经纬度/图片/描述/链接明细。
import type { OpensensemapBoxesCatalogCard } from './opensensemap-boxes-catalog-card';
export interface OpensensemapBoxesReadbackEntry { id: string; name: string; model: string; exposure: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpensensemapBoxesTrueReadback { source: 'opensensemap-boxes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OpensensemapBoxesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateOpensensemapBoxesTrueReadback(card: OpensensemapBoxesCatalogCard, rb: any): OpensensemapBoxesTrueReadback {
  if (!rb || rb.source !== 'opensensemap-boxes' || rb.trueReadback !== 'done') throw new Error('opensensemap-boxes readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('opensensemap-boxes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 1182 || rb.refetchSha256 !== '0584596fa03d256d8f9602570ec27891eb8590f4f45dbbf66d96e6c6aed2caee' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('opensensemap-boxes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.model !== c.model || e.exposure !== c.exposure || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`opensensemap-boxes readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('limit=3') || !String(rb.note).includes('not whole openSenseMap') || !String(rb.note).includes('id/name/model/exposure only')) throw new Error('opensensemap-boxes readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('opensensemap-boxes readback accepted/price');
  return rb as OpensensemapBoxesTrueReadback;
}
