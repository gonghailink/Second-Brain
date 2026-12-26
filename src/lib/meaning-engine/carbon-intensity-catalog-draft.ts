// 意义引擎第二十四门 GB Carbon Intensity 目录草案核（CMD254·liudi-real-s3ae-1225）
// 侦察真抓:api.carbonintensity.org.uk 官方(英国国家能源系统运营商 NESO
// Carbon Intensity API,无 key),/intensity/{from}/{to} 半小时碳强度;
// 响应不回总数,totalResults=null 不冒充(样本为该时间窗前 3 个半小时区间,
// API 回含窗前一区间共 4 条,草案取前 3)。电网碳强度域,与前二十三门不同域。
// NARA catalog API 回 HTML、ECB 汇率与财政部汇率域重叠,均已拒并留痕(见交付报告);
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface CarbonIntensityEntry {
  from: string; to: string; forecast: number; actual: number; index: string;
}
export interface CarbonIntensityCatalogDraft {
  source: 'carbon-intensity-gb'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: CarbonIntensityEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CARBON_INTENSITY_ENDPOINT =
  'https://api.carbonintensity.org.uk/intensity/2026-12-24T17:00Z/2026-12-24T18:30Z';
const SHA256_RE = /^[0-9a-f]{64}$/;
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/;
const INDEX_SET = new Set(['very low', 'low', 'moderate', 'high', 'very high']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`carbon-intensity ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`carbon-intensity ${w} invalid`);
  return v;
}
export function parseCarbonIntensity(jsonText: string, limit = 3): { entries: CarbonIntensityEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('carbon-intensity json invalid'); }
  const data = rec(root, 'root').data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('carbon-intensity data missing');
  const seen = new Set<string>(); const entries: CarbonIntensityEntry[] = [];
  for (const raw of data.slice(0, limit)) {
    const p = rec(raw, 'data[]');
    const from = p.from; const to = p.to;
    if (typeof from !== 'string' || !TS_RE.test(from)) throw new Error('carbon-intensity from invalid');
    if (typeof to !== 'string' || !TS_RE.test(to)) throw new Error('carbon-intensity to invalid');
    if (Date.parse(to) - Date.parse(from) !== 30 * 60 * 1000) throw new Error('carbon-intensity interval not 30min');
    if (seen.has(from)) throw new Error(`carbon-intensity entry duplicate: ${from}`);
    seen.add(from);
    const intensity = rec(p.intensity, 'intensity');
    const index = intensity.index;
    if (typeof index !== 'string' || !INDEX_SET.has(index)) throw new Error('carbon-intensity index invalid');
    entries.push({
      from, to,
      forecast: num(intensity.forecast, 'forecast'),
      actual: num(intensity.actual, 'actual'),
      index,
    });
  }
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].from !== entries[i - 1].to) throw new Error('carbon-intensity intervals not contiguous');
  }
  return { entries };
}
export function verifyCarbonIntensityCatalogDraft(d: CarbonIntensityCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'carbon-intensity-gb') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CARBON_INTENSITY_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.from));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!TS_RE.test(e.from) || !TS_RE.test(e.to)) errors.push(`ts:${e.from}`);
    if (Date.parse(e.to) - Date.parse(e.from) !== 30 * 60 * 1000) errors.push(`interval:${e.from}`);
    if (!(e.forecast >= 0) || !(e.actual >= 0)) errors.push(`value:${e.from}`);
    if (!INDEX_SET.has(e.index)) errors.push(`index:${e.from}`);
  }
  for (let i = 1; i < d.entries.length; i++) {
    if (d.entries[i].from !== d.entries[i - 1].to) errors.push('contiguous');
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
