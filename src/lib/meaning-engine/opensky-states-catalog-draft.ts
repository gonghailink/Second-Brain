// 意义引擎第一百二十四门 OpenSky 航空器状态目录草案核
// (CMD254·liudi-real-s6i7-1225)
// 侦察真抓:OpenSky Network API(无 key 匿名),/api/states/all
// 瑞士空域 bbox 查询;totalResults 4 为 states 数组长度口径,
// 样本为前三条,非全部航空器明细已明标。航空器实时状态域,
// 与 Jolpica F1 车手、CityBikes 网络、PeeringDB 互联网络不同域。
// 样本只收 icao24/callsign/originCountry/onGround/velocity,
// 不收精确经纬度/高度(混入即拒);许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:REST Countries v3.1 已弃用未选、Launch Library 2
// HTTP429 限流未选不绕、WhereTheISS HTTP200 未选(单星域窄)。
export interface OpenskyState {
  icao24: string; callsign: string; originCountry: string;
  onGround: boolean; velocity: number;
}
export interface OpenskyStatesCatalogDraft {
  source: 'opensky-states'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpenskyState[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENSKY_STATES_ENDPOINT = 'https://opensky-network.org/api/states/all?lamin=45.8389&lomin=5.9962&lamax=47.8229&lomax=10.5226';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ICAO24_RE = /^[0-9a-f]{6}$/;
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim().length === 0) throw new Error(`opensky-states ${w} invalid`);
  return v.trim();
}
export function parseOpenskyStates(jsonText: string, limit = 3): { total: number; entries: OpenskyState[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('opensky-states json invalid'); }
  if (typeof root !== 'object' || root === null || Array.isArray(root)) throw new Error('opensky-states root invalid');
  const states = (root as Record<string, unknown>).states;
  if (!Array.isArray(states) || states.length === 0) throw new Error('opensky-states list missing');
  const entries: OpenskyState[] = [];
  for (const raw of states) {
    if (!Array.isArray(raw) || raw.length < 10) throw new Error('opensky-states state invalid');
    const icao24 = raw[0];
    if (typeof icao24 !== 'string' || !ICAO24_RE.test(icao24)) throw new Error('opensky-states icao24 invalid');
    if (typeof raw[8] !== 'boolean') throw new Error('opensky-states onGround invalid');
    const velocity = raw[9] === null ? 0 : raw[9];
    if (typeof velocity !== 'number' || !Number.isFinite(velocity) || velocity < 0) throw new Error('opensky-states velocity invalid');
    if (entries.length < limit) entries.push({
      icao24, callsign: str(raw[1], 'callsign'),
      originCountry: str(raw[2], 'originCountry'),
      onGround: raw[8], velocity,
    });
  }
  return { total: states.length, entries };
}
export function verifyOpenskyStatesCatalogDraft(d: OpenskyStatesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'opensky-states') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENSKY_STATES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('OpenSky')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.icao24));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ICAO24_RE.test(e.icao24)) errors.push(`icao24:${e.icao24}`);
    if (!e.callsign || !e.originCountry) errors.push(`identity:${e.icao24}`);
    if (!(e.velocity >= 0)) errors.push(`velocity:${e.icao24}`);
    if ('latitude' in e || 'longitude' in e || 'baroAltitude' in e) errors.push(`precise-position:${e.icao24}`);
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
