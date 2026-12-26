// NWS 真读回读校验（CMD254·liudi-real-s1x-1225）
// 逐 alert id 官方 api.weather.gov/alerts/{urn:oid} 真抓，目录卡全字段 match 3/3。
import type { NwsAlertsCatalogCard } from './nws-alerts-catalog-card';
import type { NwsAlertEntry } from './nws-alerts-catalog-draft';
export interface NwsReadbackEntry extends NwsAlertEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface NwsTrueReadback { source: 'nws-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: NwsReadbackEntry[]; accepted: false; price: null; }
export function validateNwsTrueReadback(card: NwsAlertsCatalogCard, rb: any): NwsTrueReadback {
  if (!rb || rb.source !== 'nws-alerts' || rb.trueReadback !== 'done') throw new Error('nws readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('nws readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('nws readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.event !== c.event || e.severity !== c.severity || e.urgency !== c.urgency || e.certainty !== c.certainty || e.status !== c.status || e.messageType !== c.messageType || e.senderName !== c.senderName || e.areaDesc !== c.areaDesc || e.effective !== c.effective || e.expires !== c.expires || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`nws readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('nws readback accepted/price');
  return rb as NwsTrueReadback;
}
