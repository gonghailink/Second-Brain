// 意义引擎第一百六十一门 EOL 生命百科分类搜索目录草案核
// (CMD254·liudi-real-s1m16-1225)
// 侦察真抓:Encyclopedia of Life 官方 API(无 key),search
// q=Panthera leo page=1;接口明示 totalResults=155,明标
// 该查询命中口径、非 EOL 全集,样本前三条非全部明细。
// 生命百科分类搜索域,与既有 GBIF/iNaturalist/WoRMS/
// Catalogue of Life/OBIS 不同源。样本只收 id/title,不收
// link/content 摘要;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选 OpenCitations 301、REST Countries
// 301、FishBase 连接失败、MarineRegions 503、OpenTree
// GET 400 仅 POST,均未绕、如实留痕。避重复门
// 96/138/139/143/145。
export interface EolEntry {
  id: number; title: string;
}
export interface EolCatalogDraft {
  source: 'eol-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: EolEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EOL_ENDPOINT = 'https://eol.org/api/search/1.0.json?q=Panthera+leo&page=1';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`eol ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseEol(jsonText: string, limit = 3): { total: number | null; entries: EolEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('eol json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.totalResults !== 'number' || !Number.isInteger(r.totalResults) || r.totalResults < 0) throw new Error('eol totalResults invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('eol results empty');
  const entries: EolEntry[] = [];
  for (const item of r.results) {
    const e = rec(item, 'result');
    if (typeof e.id !== 'number' || !Number.isInteger(e.id)) throw new Error('eol id invalid');
    if (typeof e.title !== 'string' || e.title.length === 0) throw new Error('eol title invalid');
    if (entries.length < limit) entries.push({ id: e.id, title: e.title });
  }
  return { total: r.totalResults, entries };
}
export function verifyEolCatalogDraft(d: EolCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'eol-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EOL_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 155) errors.push('totalResults');
  if (!d.totalResultsScope.includes('155')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || !e.title) errors.push(`field:${e.id}`);
    if ('link' in e || 'content' in e) errors.push(`extra-detail:${e.id}`);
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
