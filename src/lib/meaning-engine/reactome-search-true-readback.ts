// Reactome 通路搜索真读回读校验（CMD254·liudi-real-s2m14-1225）
// 复抓官方端点 ContentService/search/query?query=apoptosis
// species=Homo sapiens page=1 rows=3，HTTP200 15681B sha 与目录卡
// 全等无漂移，身份 stId/name/type/species match 3/3（高亮标记
// 已剥离）；totalResults=905 为 numberOfMatches 查询命中口径
// 非 Reactome 全集，Pathway 分组 entriesCount=194。
import type { ReactomeCatalogCard } from './reactome-search-catalog-card';
export interface ReactomeReadbackEntry { stId: string; name: string; type: string; species: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ReactomeTrueReadback { source: 'reactome-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ReactomeReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateReactomeTrueReadback(card: ReactomeCatalogCard, rb: any): ReactomeTrueReadback {
  if (!rb || rb.source !== 'reactome-search' || rb.trueReadback !== 'done') throw new Error('reactome readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('reactome readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 905 || rb.refetchBytes !== 15681 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('reactome readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.stId !== c.stId || e.name !== c.name || e.type !== c.type || e.species !== c.species || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`reactome readback entry mismatch ${e.stId}`);
  });
  if (!String(rb.note).includes('totalResults=905') || !String(rb.note).includes('not Reactome full set')) throw new Error('reactome readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('reactome readback accepted/price');
  return rb as ReactomeTrueReadback;
}
