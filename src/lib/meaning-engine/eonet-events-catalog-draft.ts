// 意义引擎第一百六十门 NASA EONET 自然事件目录草案核
// (CMD254·liudi-real-s6k21-1225)
// 侦察真抓:NASA EONET 官方 API v3(无 key),events
// limit=3 status=open;接口未给开放事件总数,
// totalResults=null 不垫数,样本前三条非全部明细。
// 自然事件目录域,与既有 USGS 地震/GVP 火山/NWS
// 预警/SWPC 太空天气不同源。样本只收 id/title/
// categoryId/categoryTitle/sourceId,不收 geometry/
// 坐标/量级/描述/来源网址;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选 OpenAlex 429、
// Openverse 429、iDigBio 410 退役指向 GBIF(既有门
// 不重复)、Art Institute 403、ReliefWeb v1 410/v2
// 403 未批准 appname、GDELT 429,均未绕、如实留痕。
export interface EonetEntry {
  id: string; title: string; categoryId: string;
  categoryTitle: string; sourceId: string;
}
export interface EonetCatalogDraft {
  source: 'eonet-events'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: EonetEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EONET_ENDPOINT = 'https://eonet.gsfc.nasa.gov/api/v3/events?limit=3&status=open';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`eonet ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`eonet ${w} invalid`);
  return v;
}
export function parseEonet(jsonText: string, limit = 3): { total: number | null; entries: EonetEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('eonet json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.events) || r.events.length === 0) throw new Error('eonet events empty');
  const entries: EonetEntry[] = [];
  for (const item of r.events) {
    const e = rec(item, 'event');
    if (!Array.isArray(e.categories) || e.categories.length === 0) throw new Error('eonet categories empty');
    if (!Array.isArray(e.sources) || e.sources.length === 0) throw new Error('eonet sources empty');
    const c = rec(e.categories[0], 'category');
    const s = rec(e.sources[0], 'source');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'),
      title: str(e.title, 'title'),
      categoryId: str(c.id, 'categoryId'),
      categoryTitle: str(c.title, 'categoryTitle'),
      sourceId: str(s.id, 'sourceId'),
    });
  }
  return { total: null, entries };
}
export function verifyEonetCatalogDraft(d: EonetCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'eonet-events') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EONET_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || !e.categoryId || !e.categoryTitle || !e.sourceId) errors.push(`field:${e.id}`);
    if ('geometry' in e || 'coordinates' in e || 'magnitudeValue' in e || 'description' in e || 'url' in e) errors.push(`extra-detail:${e.id}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
