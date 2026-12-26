// SampleAPIs 咖啡目录 真读回读校验（CMD254·liudi-real-s2m61-1225）
// 复抓官方 api.sampleapis.com/coffee/hot，HTTP200
// 8136B，sha 与目录卡全等无漂移，id/title match
// 3/3，实查 20 条样本前三；裸数组接口未给总数字段
// refetchTotalResults=null 不垫数，/coffee/hot
// 口径、非 SampleAPIs 全集，不收
// description/ingredients/image 明细。
import type { SampleapisCoffeeCatalogCard } from './sampleapis-coffee-catalog-card';
export interface SampleapisCoffeeReadbackEntry { id: number; title: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface SampleapisCoffeeTrueReadback { source: 'sampleapis-coffee'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: SampleapisCoffeeReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateSampleapisCoffeeTrueReadback(card: SampleapisCoffeeCatalogCard, rb: any): SampleapisCoffeeTrueReadback {
  if (!rb || rb.source !== 'sampleapis-coffee' || rb.trueReadback !== 'done') throw new Error('sampleapis-coffee readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('sampleapis-coffee readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 8136 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('sampleapis-coffee readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`sampleapis-coffee readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('/coffee/hot query scope') || !String(rb.note).includes('not whole SampleAPIs') || !String(rb.note).includes('id/title only')) throw new Error('sampleapis-coffee readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('sampleapis-coffee readback accepted/price');
  return rb as SampleapisCoffeeTrueReadback;
}
