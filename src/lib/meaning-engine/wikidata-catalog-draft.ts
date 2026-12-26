// 意义引擎第三十一门 Wikidata 目录草案核（CMD254·liudi-real-s1al-1225）
// 侦察真抓:www.wikidata.org 官方(Wikimedia 知识图谱,无 key),wbsearchentities;
// limit=3 截断,响应不回匹配总数,totalResults=null 不垫数,非全部 Wikidata 实体。
// 知识图谱域,与前三十门(至 UK Police 警队)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface WikidataEntry { id: string; label: string; description: string; }
export interface WikidataCatalogDraft {
  source: 'wikidata'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: WikidataEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WIKIDATA_ENDPOINT = 'https://www.wikidata.org/w/api.php?action=wbsearchentities&search=Albert%20Einstein&language=en&format=json&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const QID_RE = /^Q[1-9][0-9]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`wikidata ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`wikidata ${w} invalid`);
  return v;
}
export function parseWikidata(jsonText: string, limit = 3): { total: null; entries: WikidataEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('wikidata json invalid'); }
  const r = rec(root, 'root');
  if (r.success !== 1) throw new Error('wikidata success missing');
  if (!Array.isArray(r.search) || r.search.length === 0) throw new Error('wikidata search missing');
  const seen = new Set<string>(); const entries: WikidataEntry[] = [];
  for (const raw of r.search) {
    const p = rec(raw, 'search[]');
    const id = str(p.id, 'id');
    if (!QID_RE.test(id)) throw new Error('wikidata id invalid');
    if (seen.has(id)) throw new Error(`wikidata entry duplicate: ${id}`);
    seen.add(id);
    const label = str(p.label, 'label');
    const description = str(p.description, 'description');
    if (entries.length < limit) entries.push({ id, label, description });
  }
  return { total: null, entries };
}
export function verifyWikidataCatalogDraft(d: WikidataCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'wikidata') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WIKIDATA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!QID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.label) errors.push(`label:${e.id}`);
    if (!e.description) errors.push(`description:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
