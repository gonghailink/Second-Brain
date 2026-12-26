// 意义引擎第一百四十九门 Launch Library 2 即将发射目录草案核
// (CMD254·liudi-real-s1m4-1225)
// 侦察真抓:The Space Devs Launch Library 2 官方 API(无 key),
// /2.2.0/launch/upcoming/?limit=3&mode=list;接口明示 count=470
// (upcoming 发射目录口径)。全球航天发射日程域,与既有
// celestrak 空间站/spaceflight 文章/nasa-images 不同源;
// 候选 OpenAlex/Semantic Scholar 429、DataCite/ChEMBL 已有门、
// DBLP/Art Institute bot 检查、OpenBrewery 403,避重改选本源。
// 样本只收 id/name/net/lspName/location/status,不收
// image/url/mission 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface LaunchEntry {
  id: string; name: string; net: string;
  lspName: string; location: string; status: string;
}
export interface LaunchLibraryCatalogDraft {
  source: 'launchlibrary-upcoming'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: LaunchEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const LAUNCHLIBRARY_ENDPOINT = 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`launchlibrary ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`launchlibrary ${w} invalid`);
  return v;
}
export function parseLaunchLibrary(jsonText: string, limit = 3): { total: number | null; entries: LaunchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('launchlibrary json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.count !== 'number' || !Number.isInteger(r.count) || r.count < 0) throw new Error('launchlibrary count invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('launchlibrary results empty');
  const entries: LaunchEntry[] = [];
  for (const item of r.results) {
    const e = rec(item, 'launch');
    const st = rec(e.status, 'status');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'), name: str(e.name, 'name'), net: str(e.net, 'net'),
      lspName: str(e.lsp_name, 'lsp_name'), location: str(e.location, 'location'),
      status: str(st.abbrev, 'status.abbrev'),
    });
  }
  return { total: r.count, entries };
}
export function verifyLaunchLibraryCatalogDraft(d: LaunchLibraryCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'launchlibrary-upcoming') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== LAUNCHLIBRARY_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('upcoming')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.net || !e.lspName || !e.location || !e.status) errors.push(`field:${e.id}`);
    if ('image' in e || 'url' in e || 'mission' in e) errors.push(`extra-detail:${e.id}`);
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
