// OpenSky 航空器状态真读回读校验（CMD254·liudi-real-s6i9-1225）
// 官方端点复抓 HTTP200 640B，实时状态轮换：states=5（目录卡 4）、
// sha 与目录卡不同如实记录不冒充全等；4b1804/4b180c 身份字段
// match，4b5e2e 复抓时已不在列 present=false。样本不收精确位置。
import type { OpenskyStatesCatalogCard } from './opensky-states-catalog-card';
export interface OpenskyStatesReadbackEntry { icao24: string; callsign: string; originCountry: string; onGround: boolean; velocity: number; present: boolean; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpenskyStatesTrueReadback { source: 'opensky-states'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; driftNote: string; trueReadback: 'done'; entries: OpenskyStatesReadbackEntry[]; accepted: false; price: null; }
export function validateOpenskyStatesTrueReadback(card: OpenskyStatesCatalogCard, rb: any): OpenskyStatesTrueReadback {
  if (!rb || rb.source !== 'opensky-states' || rb.trueReadback !== 'done') throw new Error('opensky-states readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('opensky-states readback catalog sha mismatch');
  if (rb.refetchSha256 === card.sha256 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256)) throw new Error('opensky-states readback refetch sha must record live drift');
  if (rb.checked !== 3 || rb.matchCount !== 2 || rb.refetchTotalResults !== 5 || rb.refetchBytes !== 640 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('opensky-states readback counts');
  if (!String(rb.driftNote).includes('rotate') || !String(rb.driftNote).includes('not claimed equal')) throw new Error('opensky-states readback drift note');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.icao24 !== c.icao24 || e.callsign !== c.callsign || e.originCountry !== c.originCountry || e.onGround !== c.onGround || e.velocity !== c.velocity || Object.keys(e).length !== 10 || e.httpStatus !== 200 || e.refetchBytes !== 640 || e.refetchSha256 !== rb.refetchSha256) throw new Error(`opensky-states readback entry mismatch ${e.icao24}`);
    if (i < 2 && (e.present !== true || e.match !== true)) throw new Error(`opensky-states readback present entry must match ${e.icao24}`);
    if (i === 2 && (e.present !== false || e.match !== false)) throw new Error('opensky-states readback rotated entry must be honestly absent');
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('opensky-states readback accepted/price');
  return rb as OpenskyStatesTrueReadback;
}
