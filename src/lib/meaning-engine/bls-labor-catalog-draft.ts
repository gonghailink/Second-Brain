// 意义引擎第十七门 BLS 劳工统计目录草案核（CMD254·liudi-real-s3w-1225）
// 侦察真抓:api.bls.gov public API v2 官方(美国劳工统计局 BLS,无 key),
// 序列 LNS14000000 startyear=2025&endyear=2026,返回 23 个月度数据点
// (该序列该窗口口径,非 BLS 全部序列);无注册 key 时 catalog 被源站禁用,
// 响应不含序列标题,不冒充已核标题。劳工统计域,与前十六门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface BlsLaborEntry {
  seriesId: string; year: string; period: string;
  periodName: string; value: string; latest: boolean;
}
export interface BlsLaborCatalogDraft {
  source: 'bls-labor'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: BlsLaborEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const BLS_LABOR_ENDPOINT = 'https://api.bls.gov/publicAPI/v2/timeseries/data/LNS14000000';
const SHA256_RE = /^[0-9a-f]{64}$/;
const PERIOD_RE = /^M(0[1-9]|1[0-2])$/;
const VALUE_RE = /^-?\d+(\.\d+)?$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`bls ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`bls ${w} missing`);
  return v.trim();
}
export function parseBlsLabor(jsonText: string, limit = 3): { total: number; entries: BlsLaborEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('bls json invalid'); }
  const r = rec(root, 'root');
  if (r.status !== 'REQUEST_SUCCEEDED') throw new Error('bls status invalid');
  const series = rec(r.Results, 'Results').series;
  if (!Array.isArray(series) || series.length !== 1) throw new Error('bls series missing');
  const s = rec(series[0], 'series[0]');
  const seriesId = str(s.seriesID, 'seriesID');
  if (!Array.isArray(s.data) || s.data.length === 0) throw new Error('bls data missing');
  const seen = new Set<string>(); const entries: BlsLaborEntry[] = [];
  for (const raw of s.data.slice(0, limit)) {
    const p = rec(raw, 'data[]');
    const year = str(p.year, 'year'); const period = str(p.period, 'period');
    if (!/^\d{4}$/.test(year) || !PERIOD_RE.test(period)) throw new Error('bls year/period invalid');
    const key = `${year}-${period}`;
    if (seen.has(key)) throw new Error(`bls entry duplicate: ${key}`);
    seen.add(key);
    const value = str(p.value, 'value');
    if (!VALUE_RE.test(value)) throw new Error('bls value invalid');
    entries.push({ seriesId, year, period, periodName: str(p.periodName, 'periodName'), value, latest: p.latest === 'true' });
  }
  return { total: s.data.length, entries };
}
export function verifyBlsLaborCatalogDraft(d: BlsLaborCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'bls-labor') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== BLS_LABOR_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('monthly data points')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.year}-${e.period}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (e.seriesId !== 'LNS14000000') errors.push(`seriesId:${e.seriesId}`);
    if (!PERIOD_RE.test(e.period)) errors.push(`period:${e.period}`);
    if (!VALUE_RE.test(e.value)) errors.push(`value:${e.value}`);
  }
  if (d.entries.filter((e) => e.latest).length !== 1) errors.push('latest-count');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
