// 意义引擎第五门 USGS 地震目录草案核（CMD252·liudi-real-s3g-1225）
// 侦察真抓:USGS 官方 FDSN event API(无 key)M5+ 最近 3 条 + count 默认窗计数。
// 本文件只做真样本解析+草案卡校验,不冒充送判/八维/真读;三者恒 pending。
// count 口径:未传 starttime/endtime,160 为服务端默认时间窗计数,非全目录总数。
export interface UsgsEntry {
  id: string; mag: number; place: string; timeMs: number; timeIso: string;
  updatedMs: number; status: string; tsunami: number; sig: number;
  net: string; code: string; longitude: number; latitude: number;
  depthKm: number; url: string; detail: string;
}
export interface UsgsCatalogDraft {
  source: 'usgs-earthquake'; door: 'official-open-api';
  endpoint: string; query: string; fetchedAt: string; httpStatus: number;
  bytes: number; sha256: string; apiVersion: string;
  countEndpoint: string; countHttpStatus: number; countBytes: number;
  countSha256: string; countDefaultWindow: number; maxAllowed: number;
  sampleCount: number; entries: UsgsEntry[]; route: 'gw_bus';
  sendJudge: 'pending'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null; cmd: 'CMD20261225252'; status: 'draft-not-sent';
  note: string;
}
export const USGS_ENDPOINT = 'https://earthquake.usgs.gov/fdsnws/event/1/query';
export const USGS_QUERY = 'format=geojson&limit=3&orderby=time&minmagnitude=5';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`usgs ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`usgs ${w} missing`);
  return v.trim();
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`usgs ${w} not number`);
  return v;
}
export function parseUsgsEarthquakes(jsonText: string): { apiVersion: string; generatedMs: number; entries: UsgsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('usgs json invalid'); }
  const r = rec(root, 'root');
  if (r.type !== 'FeatureCollection') throw new Error('usgs type invalid');
  const meta = rec(r.metadata, 'metadata');
  if (meta.status !== 200) throw new Error('usgs metadata status not 200');
  if (!Array.isArray(r.features) || r.features.length === 0) throw new Error('usgs features empty');
  const seen = new Set<string>();
  const entries = r.features.map((raw) => {
    const f = rec(raw, 'feature');
    const id = str(f.id, 'id');
    if (seen.has(id)) throw new Error(`usgs id duplicate: ${id}`);
    seen.add(id);
    const p = rec(f.properties, 'properties');
    const g = rec(f.geometry, 'geometry');
    if (g.type !== 'Point' || !Array.isArray(g.coordinates) || g.coordinates.length !== 3) {
      throw new Error('usgs geometry invalid');
    }
    const [longitude, latitude, depthKm] = g.coordinates.map((c, i) => num(c, `coord${i}`));
    if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) throw new Error('usgs coords out of range');
    const mag = num(p.mag, 'mag');
    if (mag < 5) throw new Error('usgs mag below query floor 5');
    const timeMs = num(p.time, 'time');
    return {
      id, mag, place: str(p.place, 'place'), timeMs,
      timeIso: new Date(timeMs).toISOString(),
      updatedMs: num(p.updated, 'updated'), status: str(p.status, 'status'),
      tsunami: num(p.tsunami, 'tsunami'), sig: num(p.sig, 'sig'),
      net: str(p.net, 'net'), code: str(p.code, 'code'),
      longitude, latitude, depthKm,
      url: str(p.url, 'url'), detail: str(p.detail, 'detail'),
    };
  });
  // orderby=time:时间必须严格降序
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].timeMs >= entries[i - 1].timeMs) throw new Error('usgs orderby time violated');
  }
  return { apiVersion: str(meta.api, 'api'), generatedMs: num(meta.generated, 'generated'), entries };
}
export function validateUsgsCatalogDraft(card: UsgsCatalogDraft): void {
  if (card.source !== 'usgs-earthquake') throw new Error('usgs card source invalid');
  if (card.door !== 'official-open-api') throw new Error('usgs card door invalid');
  if (card.endpoint !== USGS_ENDPOINT) throw new Error('usgs card endpoint invalid');
  if (card.query !== USGS_QUERY) throw new Error('usgs card query invalid');
  if (card.httpStatus !== 200 || card.countHttpStatus !== 200) throw new Error('usgs card http not 200');
  if (!SHA256_RE.test(card.sha256) || !SHA256_RE.test(card.countSha256)) throw new Error('usgs card sha256 invalid');
  if (!Number.isInteger(card.countDefaultWindow) || card.countDefaultWindow < card.sampleCount) {
    throw new Error('usgs card countDefaultWindow invalid');
  }
  if (!Array.isArray(card.entries) || card.sampleCount !== card.entries.length || card.entries.length === 0) {
    throw new Error('usgs card sampleCount mismatch');
  }
  const seen = new Set<string>();
  for (const e of card.entries) {
    if (seen.has(e.id)) throw new Error(`usgs card id duplicate: ${e.id}`);
    seen.add(e.id);
    if (e.mag < 5 || !e.place) throw new Error('usgs card entry incomplete');
    if (e.url !== `https://earthquake.usgs.gov/earthquakes/eventpage/${e.id}`) throw new Error(`usgs card url mismatch: ${e.id}`);
    if (new Date(e.timeMs).toISOString() !== e.timeIso.replace(/\.000Z$/, '.000Z') && Math.abs(Date.parse(e.timeIso) - e.timeMs) > 0) {
      throw new Error(`usgs card time mismatch: ${e.id}`);
    }
  }
  if (card.route !== 'gw_bus') throw new Error('usgs card route invalid');
  if (card.sendJudge !== 'pending' || card.baweiVerdict !== 'pending' || card.trueReadback !== 'pending') {
    throw new Error('usgs card pending trio must stay pending until real chain');
  }
  if (card.accepted !== false || card.price !== null) throw new Error('usgs card accepted/price invalid');
  if (card.cmd !== 'CMD20261225252') throw new Error('usgs card cmd invalid');
  if (card.status !== 'draft-not-sent') throw new Error('usgs card status invalid');
}
// 正式目录卡（liudi-real-s3h-1225）:草案证据原样升级 status,三 pending 不变。
export type UsgsCatalogCard = Omit<UsgsCatalogDraft, 'status'> & { status: 'catalog-registered-not-sent' };
export function validateUsgsCatalogCard(card: UsgsCatalogCard): void {
  if (card.status !== 'catalog-registered-not-sent') throw new Error('usgs card status invalid');
  validateUsgsCatalogDraft({ ...card, status: 'draft-not-sent' });
}
