// 意义引擎第一百五十九门 DBpedia 城市实体 SPARQL 草案核
// (CMD254·liudi-real-s2m16-1225)
// 侦察真抓:DBpedia 官方 SPARQL 端点(无 key),City 类型
// 英文 label LIMIT 3;接口未给总数,totalResults=null
// 诚实不垫数(样本口径,非 DBpedia 全集)。知识图谱域,
// 与既有 Wikidata 不同源,避重复门 96/138/139/143/145。
// 样本只收 uri/label,不收 abstract/坐标/人口等明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:OpenAlex/Semantic Scholar 429、Open Brewery
// DB/Art Institute 403、data.gov 404、data.europa 400、
// data.gov.au/Open Elevation 503,均未绕、如实留痕。
export interface DbpediaEntry { uri: string; label: string; }
export interface DbpediaCatalogDraft {
  source: 'dbpedia-cities'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: DbpediaEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DBPEDIA_ENDPOINT = 'https://dbpedia.org/sparql?query=SELECT+%3Fs+%3Flabel+WHERE+%7B+%3Fs+a+%3Chttp%3A%2F%2Fdbpedia.org%2Fontology%2FCity%3E+%3B+%3Chttp%3A%2F%2Fwww.w3.org%2F2000%2F01%2Frdf-schema%23label%3E+%3Flabel+.+FILTER%28lang%28%3Flabel%29%3D%27en%27%29+%7D+LIMIT+3&format=application%2Fsparql-results%2Bjson';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`dbpedia ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`dbpedia ${w} invalid`);
  return v;
}
export function parseDbpedia(jsonText: string, limit = 3): { total: number | null; entries: DbpediaEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('dbpedia json invalid'); }
  const r = rec(root, 'root');
  const results = rec(r.results, 'results');
  if (!Array.isArray(results.bindings) || results.bindings.length === 0) throw new Error('dbpedia bindings empty');
  const entries: DbpediaEntry[] = [];
  for (const item of results.bindings) {
    const b = rec(item, 'binding');
    const s = rec(b.s, 's'); const label = rec(b.label, 'label');
    if (entries.length < limit) entries.push({
      uri: str(s.value, 'uri'), label: str(label.value, 'label'),
    });
  }
  return { total: null, entries };
}
export function verifyDbpediaCatalogDraft(d: DbpediaCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'dbpedia-cities') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DBPEDIA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.uri));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.uri || !e.label) errors.push(`field:${e.uri}`);
    if ('abstract' in e || 'latitude' in e || 'longitude' in e || 'population' in e) errors.push(`extra-detail:${e.uri}`);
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
