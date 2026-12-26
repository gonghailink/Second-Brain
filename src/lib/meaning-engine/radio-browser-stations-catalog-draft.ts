// 意义引擎第二百一十七门 Radio Browser 电台目录
// 草案核(CMD254·liudi-real-s1m85-1225)
// 侦察真抓:Radio Browser API(无 key)
// json/stations/topvote/3
// 响应为数组、无总数段,totalResults=null 不垫数,
// topvote/3 的 3 是查询量,样本前三非全部电台明细。
// 网络电台目录域,与既有 deezer-search、itunes-search、
// musicbrainz-artists、mangadex-manga 等不同源,
// 已查实盘 211 件草案避重,
// 避重复门 96/138/139/143/145/172、避 216 在制 coinlore-tickers;
// 候选 le-systeme-solaire 401(须 key)、jikan 超时未绕行。
// 样本只收 stationUuid/name/countryCode/language/votes/codec,
// 不收 url/url_resolved/homepage/favicon/tags/geo 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface RadioBrowserStationsEntry {
  stationUuid: string;
  name: string;
  countryCode: string;
  language: string;
  votes: number;
  codec: string;
}
export interface RadioBrowserStationsCatalogDraft {
  source: 'radio-browser-stations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: RadioBrowserStationsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const RADIO_BROWSER_STATIONS_ENDPOINT = 'https://de1.api.radio-browser.info/json/stations/topvote/3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseRadioBrowserStations(payload: unknown, limit = 3): { total: number | null; entries: RadioBrowserStationsEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('radio-browser-stations entries empty');
  const entries: RadioBrowserStationsEntry[] = [];
  for (const item of payload) {
    const r = item as Record<string, unknown>;
    if (typeof r?.stationuuid !== 'string' || !r.stationuuid) throw new Error('radio-browser-stations field invalid');
    if (typeof r?.name !== 'string' || !r.name) throw new Error('radio-browser-stations field invalid');
    if (typeof r?.countrycode !== 'string' || !r.countrycode) throw new Error('radio-browser-stations field invalid');
    if (typeof r?.language !== 'string' || !r.language) throw new Error('radio-browser-stations field invalid');
    if (typeof r?.votes !== 'number') throw new Error('radio-browser-stations field invalid');
    if (typeof r?.codec !== 'string' || !r.codec) throw new Error('radio-browser-stations field invalid');
    if (entries.length < limit) entries.push({ stationUuid: r.stationuuid, name: r.name, countryCode: r.countrycode, language: r.language, votes: r.votes, codec: r.codec });
    else break;
  }
  if (entries.length === 0) throw new Error('radio-browser-stations entries empty');
  return { total: null, entries };
}
export function verifyRadioBrowserStationsCatalogDraft(d: RadioBrowserStationsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'radio-browser-stations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== RADIO_BROWSER_STATIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.stationUuid));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.stationUuid || !e.name || !e.countryCode || !e.language || typeof e.votes !== 'number' || !e.codec) errors.push(`field:${e.stationUuid}`);
    if ('url' in e || 'url_resolved' in e || 'homepage' in e || 'favicon' in e || 'tags' in e) errors.push(`extra-detail:${e.stationUuid}`);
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
