// 意义引擎第一百一十八门 Hipolabs Universities 高校目录草案核
// (CMD254·liudi-real-s1h8-1225)
// 侦察真抓:Hipolabs Universities API(无 key),country=Germany;
// totalResults 321 为返回数组长度口径,样本为前三条,非全部高校明细。
// 高等教育机构目录域,与 ROR 研究机构、ORCID 研究者、
// UK Parliament Members 不同域。
// 样本只收 name/alphaTwoCode/country/stateProvince/domainCount/
// firstDomain,不收 web_pages 全量;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:OpenBreweryDB HTTP403 未选、Jikan 超时未选、
// REST Countries HTTP301 未选、Art Institute Chicago HTTP403 未选、
// DataUSA HTTP404 未选、SpaceX 超时未选,均未绕;
// Nationalize/Agify HTTP200 未选(姓名推断域不如高校目录硬)。
export interface HipolabsUniversity {
  name: string; alphaTwoCode: string; country: string;
  stateProvince: string | null; domainCount: number; firstDomain: string;
}
export interface HipolabsUniversitiesCatalogDraft {
  source: 'hipolabs-universities'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: HipolabsUniversity[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HIPOLABS_UNIVERSITIES_ENDPOINT = 'https://universities.hipolabs.com/search?country=Germany';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`hipolabs-universities ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseHipolabsUniversities(jsonText: string, limit = 3): { total: number; entries: HipolabsUniversity[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hipolabs-universities json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('hipolabs-universities entries missing');
  const entries: HipolabsUniversity[] = [];
  for (const raw of root) {
    const e = rec(raw, 'entry');
    if (typeof e.name !== 'string' || e.name.length === 0) throw new Error('hipolabs-universities name invalid');
    if (typeof e.alpha_two_code !== 'string' || !/^[A-Z]{2}$/.test(e.alpha_two_code)) throw new Error('hipolabs-universities alpha_two_code invalid');
    if (typeof e.country !== 'string' || e.country.length === 0) throw new Error('hipolabs-universities country invalid');
    const sp = e['state-province'];
    if (sp !== null && typeof sp !== 'string') throw new Error('hipolabs-universities state-province invalid');
    if (!Array.isArray(e.domains) || e.domains.length === 0 || typeof e.domains[0] !== 'string') throw new Error('hipolabs-universities domains missing');
    if (entries.length < limit) entries.push({
      name: e.name as string, alphaTwoCode: e.alpha_two_code as string,
      country: e.country as string, stateProvince: sp as string | null,
      domainCount: e.domains.length, firstDomain: e.domains[0] as string,
    });
  }
  return { total: root.length, entries };
}
export function verifyHipolabsUniversitiesCatalogDraft(d: HipolabsUniversitiesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hipolabs-universities') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HIPOLABS_UNIVERSITIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Hipolabs')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name) errors.push(`name:${e.name}`);
    if (!/^[A-Z]{2}$/.test(e.alphaTwoCode)) errors.push(`alphaTwoCode:${e.name}`);
    if (!e.country) errors.push(`country:${e.name}`);
    if (!Number.isInteger(e.domainCount) || e.domainCount <= 0) errors.push(`domainCount:${e.name}`);
    if (!e.firstDomain) errors.push(`firstDomain:${e.name}`);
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
