// EA 洪水预警真读回读校验（CMD254·liudi-real-s1av-1225）
// 逐 floodAreaID 官方 /id/floods/{id} 真抓 3/3 HTTP200，目录卡全字段
// floodAreaID/description/eaAreaName/isTidal/severity/severityLevel/
// timeRaised match 3/3；每响应 meta publisher=Environment Agency、
// licence=OGL v3.0 URL。
import type { EaFloodsCatalogCard } from './ea-floods-catalog-card';
import type { EaFloodEntry } from './ea-floods-catalog-draft';
export interface EaFloodsReadbackEntry extends EaFloodEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface EaFloodsTrueReadback { source: 'ea-floods'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: EaFloodsReadbackEntry[]; accepted: false; price: null; }
export function validateEaFloodsTrueReadback(card: EaFloodsCatalogCard, rb: any): EaFloodsTrueReadback {
  if (!rb || rb.source !== 'ea-floods' || rb.trueReadback !== 'done') throw new Error('ea-floods readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ea-floods readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ea-floods readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.floodAreaID !== c.floodAreaID || e.description !== c.description || e.eaAreaName !== c.eaAreaName || e.isTidal !== c.isTidal || e.severity !== c.severity || e.severityLevel !== c.severityLevel || e.timeRaised !== c.timeRaised || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`ea-floods readback entry mismatch ${e.floodAreaID}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ea-floods readback accepted/price');
  return rb as EaFloodsTrueReadback;
}
