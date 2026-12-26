// 意义引擎第十五门 Library of Congress 馆藏检索目录草案核（CMD254·liudi-real-s2u-1225）
// 侦察真抓:loc.gov 官方 JSON API(美国国会图书馆,无 key),q=artificial intelligence 取 3 条,
// pagination.total=108051(该查询命中总数,非全馆藏)。馆藏书目域,与前十四门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,不冒充送判/八维/真读,三者恒 pending。
export interface LocEntry {
  id: string; title: string; date: string | null; url: string;
  originalFormat: string[]; accessRestricted: boolean;
}
export interface LocCatalogDraft {
  source: 'loc-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: LocEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const LOC_ENDPOINT = 'https://www.loc.gov/search/';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`loc ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`loc ${w} missing`);
  return v.trim();
}
export function parseLocSearch(jsonText: string, limit = 3): { total: number; entries: LocEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('loc json invalid'); }
  const r = rec(root, 'root');
  const total = rec(r.pagination, 'pagination').total;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('loc pagination.total invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('loc results missing');
  const seen = new Set<string>(); const entries: LocEntry[] = [];
  for (const raw of r.results.slice(0, limit)) {
    const e = rec(raw, 'results[]');
    const id = str(e.id, 'id');
    if (!/^https?:\/\//.test(id)) throw new Error('loc id invalid');
    if (seen.has(id)) throw new Error(`loc entry duplicate: ${id}`);
    seen.add(id);
    const fmt = e.original_format;
    if (!Array.isArray(fmt) || fmt.some((x) => typeof x !== 'string')) throw new Error('loc original_format invalid');
    entries.push({
      id, title: str(e.title, 'title'),
      date: typeof e.date === 'string' && e.date.trim() !== '' ? e.date.trim() : null,
      url: str(e.url, 'url'), originalFormat: fmt as string[],
      accessRestricted: e.access_restricted === true,
    });
  }
  return { total: total as number, entries };
}
export function verifyLocCatalogDraft(d: LocCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'loc-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== LOC_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('pagination.total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^https?:\/\//.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.title || !e.url) errors.push(`name:${e.id}`);
    if (!Array.isArray(e.originalFormat)) errors.push(`format:${e.id}`);
    if (typeof e.accessRestricted !== 'boolean') errors.push(`access:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
