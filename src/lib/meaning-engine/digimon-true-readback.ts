// Digimon 数码兽目录 真读回读校验（CMD254·liudi-real-s2m69-1225）
// 复抓 digimon-api.vercel.app/api/digimon，HTTP200
// 20261B，sha 与目录卡全等无漂移，name/level
// match 3/3，实查数组长 209 样本前三；裸数组接口未给
// 总数字段 refetchTotalResults=null 不垫数，
// /api/digimon 口径、非 Digimon 全集，不收 img 明细。
import type { DigimonCatalogCard } from './digimon-catalog-card';
export interface DigimonReadbackEntry { name: string; level: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DigimonTrueReadback { source: 'digimon'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: DigimonReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateDigimonTrueReadback(card: DigimonCatalogCard, rb: any): DigimonTrueReadback {
  if (!rb || rb.source !== 'digimon' || rb.trueReadback !== 'done') throw new Error('digimon readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('digimon readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 20261 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('digimon readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.level !== c.level || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`digimon readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('/api/digimon query scope') || !String(rb.note).includes('not whole Digimon') || !String(rb.note).includes('name/level only')) throw new Error('digimon readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('digimon readback accepted/price');
  return rb as DigimonTrueReadback;
}
