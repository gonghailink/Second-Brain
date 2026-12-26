// 意义引擎第十一门 Eurostat 目录草案核（CMD254·liudi-real-s6q-1225）
// 侦察真抓:Eurostat 官方 dissemination statistics API(ec.europa.eu,欧盟统计局,无 key),
// demo_pjan 数据集 DE/FR/IT 2024 年 1 月 1 日总人口(JSON-stat 2.0)。
// 该查询只回所选维度格,不返回全库总数,totalResults=null 不冒充;许可未核,商用不假设。
// 本文件只做真样本解析+草案卡校验,不冒充送判/八维/真读;三者恒 pending。
export interface EurostatPopulationEntry {
  geo: string; geoLabel: string; time: string;
  population: number; status: string | null;
}
export interface EurostatCatalogDraft {
  source: 'eurostat-demo-pjan'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; dataset: string; datasetLabel: string;
  sourceAgency: string; updated: string;
  totalResults: null; totalResultsScope: string; sampleCount: number;
  entries: EurostatPopulationEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EUROSTAT_ENDPOINT =
  'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_pjan?format=JSON&lang=EN&geo=DE&geo=FR&geo=IT&time=2024&sex=T&age=TOTAL&unit=NR';
const SHA256_RE = /^[0-9a-f]{64}$/;
const GEO_RE = /^[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`eurostat ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`eurostat ${w} missing`);
  return v.trim();
}
export function parseEurostatPopulation(jsonText: string): EurostatPopulationEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('eurostat json invalid'); }
  const r = rec(root, 'root');
  if (r.class !== 'dataset' || r.source !== 'ESTAT') throw new Error('eurostat not ESTAT dataset');
  const dim = rec(r.dimension, 'dimension');
  const geoCat = rec(rec(dim.geo, 'geo').category, 'geo.category');
  const index = rec(geoCat.index, 'geo.index');
  const label = rec(geoCat.label, 'geo.label');
  const timeCat = rec(rec(dim.time, 'time').category, 'time.category');
  const times = Object.keys(rec(timeCat.index, 'time.index'));
  if (times.length !== 1 || !/^\d{4}$/.test(times[0])) throw new Error('eurostat time invalid');
  const value = rec(r.value, 'value');
  const status = r.status === undefined ? {} : rec(r.status, 'status');
  const geos = Object.entries(index).sort((a, b) => Number(a[1]) - Number(b[1]));
  if (geos.length === 0) throw new Error('eurostat geo missing');
  const seen = new Set<string>();
  return geos.map(([geo, pos]) => {
    if (!GEO_RE.test(geo) || seen.has(geo)) throw new Error(`eurostat geo invalid: ${geo}`);
    seen.add(geo);
    const pop = value[String(pos)];
    if (typeof pop !== 'number' || !Number.isInteger(pop) || pop <= 0) {
      throw new Error(`eurostat population invalid: ${geo}`);
    }
    const st = status[String(pos)];
    return {
      geo,
      geoLabel: str(label[geo], `geo.label.${geo}`),
      time: times[0],
      population: pop,
      status: st === undefined ? null : str(st, `status.${geo}`),
    };
  });
}
export function verifyEurostatCatalogDraft(d: EurostatCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'eurostat-demo-pjan') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EUROSTAT_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.dataset !== 'DEMO_PJAN' || d.sourceAgency !== 'ESTAT') errors.push('dataset/agency');
  if (!d.datasetLabel || !d.updated) errors.push('label/updated');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('not-returned')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const geos = new Set(d.entries.map((e) => e.geo));
  if (geos.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!GEO_RE.test(e.geo)) errors.push(`geo:${e.geo}`);
    if (!/^\d{4}$/.test(e.time)) errors.push(`time:${e.geo}`);
    if (!Number.isInteger(e.population) || e.population <= 0) errors.push(`population:${e.geo}`);
    if (!e.geoLabel) errors.push(`label:${e.geo}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
