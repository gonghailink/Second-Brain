// 意义引擎第一百七十九门 ITIS 俗名检索
// 草案核(CMD254·liudi-real-s6k44-1225)
// 侦察真抓:Integrated Taxonomic Information
// System(ITIS)官方 WebService(无 key),
// searchByCommonName?srchKey=trout;接口未给
// 总数字段 totalResults=null 不垫数,本次实查
// commonNames 85 条,样本前三非全部明细。
// 生物分类学俗名域,与既有 GBIF/EOL/WoRMS/
// iNaturalist 等不同源,已查实盘 173 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 候选 Open Food Facts 503 需账号、Openverse
// 429 节流、le-systeme-solaire 401 需 key,
// 均未绕;FBI wanted 含个人数据不取。
// 样本只收 commonName/language/tsn,不收
// class 等明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface ItisCommonNameSearchEntry {
  commonName: string; language: string; tsn: string;
}
export interface ItisCommonNameSearchCatalogDraft {
  source: 'itis-common-name-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: ItisCommonNameSearchEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ITIS_COMMON_NAME_SEARCH_ENDPOINT = 'https://www.itis.gov/ITISWebService/jsonservice/searchByCommonName';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseItisCommonNameSearch(jsonText: string, limit = 3): { total: number | null; entries: ItisCommonNameSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('itis-common-name-search json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('itis-common-name-search root invalid');
  const r = root as Record<string, unknown>;
  if (!Array.isArray(r.commonNames)) {
    throw new Error('itis-common-name-search data invalid');
  }
  const entries: ItisCommonNameSearchEntry[] = [];
  for (const item of r.commonNames) {
    if (!item || typeof item !== 'object') throw new Error('itis-common-name-search entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.commonName !== 'string' || e.commonName.length === 0
      || typeof e.language !== 'string' || e.language.length === 0
      || typeof e.tsn !== 'string' || !/^[0-9]+$/.test(e.tsn)) {
      throw new Error('itis-common-name-search field invalid');
    }
    if (entries.length < limit) entries.push({ commonName: e.commonName, language: e.language, tsn: e.tsn });
  }
  if (entries.length === 0) throw new Error('itis-common-name-search entries empty');
  return { total: null, entries };
}
export function verifyItisCommonNameSearchCatalogDraft(d: ItisCommonNameSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'itis-common-name-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ITIS_COMMON_NAME_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('trout')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.commonName}|${e.tsn}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.commonName || !e.language || !/^[0-9]+$/.test(e.tsn)) errors.push(`field:${e.tsn}`);
    if ('class' in e) errors.push(`extra-detail:${e.tsn}`);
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
