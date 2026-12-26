// OpenDota 真读回读校验（CMD254·liudi-real-s6h2-1225）
// 清单复抓 21987B sha 与目录卡全等、totalResults=128 未漂移
// （返回数组长度全名录口径，样本清单前三条非全部英雄明细）；
// 逐 id 官方 /api/constants/heroes/{id} 探针 404 如实留痕不绕，
// 改经官方 /api/constants/heroes 按 id 键核 3/3 HTTP200，
// id/name/localizedName/primaryAttr/attackType/legs 与目录卡
// match 3/3；样本不收 roles。
import type { OpendotaHeroesCatalogCard } from './opendota-heroes-catalog-card';
export interface OpendotaHeroesReadbackEntry { id: number; name: string; localizedName: string; primaryAttr: string; attackType: string; legs: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpendotaHeroesTrueReadback { source: 'opendota-heroes'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: OpendotaHeroesReadbackEntry[]; accepted: false; price: null; }
export function validateOpendotaHeroesTrueReadback(card: OpendotaHeroesCatalogCard, rb: any): OpendotaHeroesTrueReadback {
  if (!rb || rb.source !== 'opendota-heroes' || rb.trueReadback !== 'done') throw new Error('opendota-heroes readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('opendota-heroes readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 128 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('opendota-heroes readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.localizedName !== c.localizedName || e.primaryAttr !== c.primaryAttr || e.attackType !== c.attackType || e.legs !== c.legs || 'roles' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`opendota-heroes readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('opendota-heroes readback accepted/price');
  return rb as OpendotaHeroesTrueReadback;
}
