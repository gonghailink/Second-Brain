// RCSB PDB 结构条目检索真读回读校验（CMD254·liudi-real-s1e1-1225）
// 清单复抓 HTTP200 286B、totalResults=97555 未漂移、样本三条
// identifier/score 与目录卡一致；复抓 sha 与目录卡不同——query_id
// 每次随机（样本不收 query_id），如实登记不冒充 sha 全等。
// 逐 identifier 官方 data.rcsb.org entry API 真抓 3/3 HTTP200，
// entry.id 与目录卡 match 3/3，resolutionCombined 均 <2 与查询口径合。
import type { RcsbCatalogCard } from './rcsb-pdb-entries-catalog-card';
export interface RcsbReadbackEntry { identifier: string; score: number; resolutionCombined: number[]; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface RcsbTrueReadback { source: 'rcsb-pdb-entries'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: RcsbReadbackEntry[]; accepted: false; price: null; }
export function validateRcsbTrueReadback(card: RcsbCatalogCard, rb: any): RcsbTrueReadback {
  if (!rb || rb.source !== 'rcsb-pdb-entries' || rb.trueReadback !== 'done') throw new Error('rcsb-pdb-entries readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('rcsb-pdb-entries readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 97555 || rb.refetchBytes !== 286 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || rb.refetchSha256 === card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('rcsb-pdb-entries readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.identifier !== c.identifier || e.score !== c.score || 'query_id' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)
      || !Array.isArray(e.resolutionCombined) || !e.resolutionCombined.length || !e.resolutionCombined.every((x: any) => typeof x === 'number' && x < 2)) throw new Error(`rcsb-pdb-entries readback entry mismatch ${e.identifier}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('rcsb-pdb-entries readback accepted/price');
  return rb as RcsbTrueReadback;
}
