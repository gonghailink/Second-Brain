// 意义引擎第五十六门 ROR 研究机构注册目录草案核（CMD254·liudi-real-s6bn-1225）
// 侦察真抓:ROR 官方 API v2(无 key),organizations query.advanced
// locations.geonames_details.country_code:"GB" AND types:"education" page=1;
// number_of_results=602 为该查询口径命中总数,样本为第一页前三条,非全部 ROR 机构明细。
// 研究机构注册域,与 GLEIF 法人识别码、ORCID 研究者识别码不同域。
// 样本只收 id/name/status/types/countryCode/established,不收地址坐标与外部标识;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface RorOrganizationEntry {
  id: string; name: string; status: string; types: string[];
  countryCode: string; established: number | null;
}
export interface RorOrganizationsCatalogDraft {
  source: 'ror-organizations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: RorOrganizationEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ROR_ORGANIZATIONS_ENDPOINT = 'https://api.ror.org/v2/organizations?query.advanced=locations.geonames_details.country_code%3A%22GB%22+AND+types%3A%22education%22&page=1';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^https:\/\/ror\.org\/0[0-9a-z]{8}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ror-organizations ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`ror-organizations ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ror-organizations ${w} invalid`);
  return v;
}
export function parseRorOrganizations(jsonText: string, limit = 3): { total: number; entries: RorOrganizationEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ror-organizations json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.items) || r.items.length === 0) throw new Error('ror-organizations entries missing');
  const total = num(r.number_of_results, 'number_of_results');
  if (!Number.isInteger(total) || total <= 0) throw new Error('ror-organizations total invalid');
  const entries: RorOrganizationEntry[] = [];
  for (const raw of r.items) {
    const d = rec(raw, 'item');
    const id = str(d.id, 'id');
    if (!ID_RE.test(id)) throw new Error(`ror-organizations id invalid: ${id}`);
    if (!Array.isArray(d.names) || d.names.length === 0) throw new Error(`ror-organizations names missing: ${id}`);
    let name: string | null = null;
    for (const rawName of d.names) {
      const n = rec(rawName, 'name');
      if (Array.isArray(n.types) && n.types.includes('ror_display')) name = str(n.value, 'name.value');
    }
    if (name === null) throw new Error(`ror-organizations ror_display missing: ${id}`);
    if (!Array.isArray(d.types) || d.types.length === 0) throw new Error(`ror-organizations types missing: ${id}`);
    const types = d.types.map((t) => str(t, 'types'));
    if (!Array.isArray(d.locations) || d.locations.length === 0) throw new Error(`ror-organizations locations missing: ${id}`);
    const geo = rec(rec(d.locations[0], 'location').geonames_details, 'geonames_details');
    const countryCode = str(geo.country_code, 'country_code');
    if (!COUNTRY_RE.test(countryCode)) throw new Error(`ror-organizations countryCode invalid: ${id}`);
    let established: number | null = null;
    if (d.established !== null && d.established !== undefined) {
      established = num(d.established, 'established');
      if (!Number.isInteger(established) || established <= 0) throw new Error(`ror-organizations established invalid: ${id}`);
    }
    if (entries.length < limit) {
      entries.push({ id, name, status: str(d.status, 'status'), types, countryCode, established });
    }
  }
  return { total, entries };
}
export function verifyRorOrganizationsCatalogDraft(d: RorOrganizationsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ror-organizations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ROR_ORGANIZATIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('query.advanced')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.status) errors.push(`status:${e.id}`);
    if (!e.types.includes('education')) errors.push(`types:${e.id}`);
    if (!COUNTRY_RE.test(e.countryCode)) errors.push(`countryCode:${e.id}`);
    if (e.established !== null && (!Number.isInteger(e.established) || e.established <= 0)) errors.push(`established:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
