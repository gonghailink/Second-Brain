// 意义引擎第一百七十八门 Met 博物馆馆藏检索
// 草案核(CMD254·liudi-real-s2m36-1225)
// 侦察真抓:The Metropolitan Museum of Art
// Open Access 官方 collection API(无 key),
// v1.1/search?q=sunflowers&limit=3&offset=0;
// total=179 明标 sunflowers 检索口径、非馆藏
// 全集,样本前三 objectID 非全部明细。
// 博物馆馆藏文化域,与既有 Cleveland/GBIF/
// EuropePMC 等不同源,已查实盘 172 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 候选 Semantic Scholar 429、DataUSA 404、
// Art Institute 403、OpenBreweryDB 403,均未绕;
// Met v1 search 已退役 410,按官方指引改 v1.1。
// 样本只收 objectId,不收作品明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface MetmuseumCollectionSearchEntry {
  objectId: number;
}
export interface MetmuseumCollectionSearchCatalogDraft {
  source: 'metmuseum-collection-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: MetmuseumCollectionSearchEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const METMUSEUM_COLLECTION_SEARCH_ENDPOINT = 'https://collectionapi.metmuseum.org/public/collection/v1.1/search';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseMetmuseumCollectionSearch(jsonText: string, limit = 3): { total: number | null; entries: MetmuseumCollectionSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('metmuseum-collection-search json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('metmuseum-collection-search root invalid');
  const r = root as Record<string, unknown>;
  if (typeof r.total !== 'number' || !Number.isInteger(r.total) || r.total < 0
    || !Array.isArray(r.objectIDs)) {
    throw new Error('metmuseum-collection-search data invalid');
  }
  const entries: MetmuseumCollectionSearchEntry[] = [];
  for (const item of r.objectIDs) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item <= 0) {
      throw new Error('metmuseum-collection-search objectId invalid');
    }
    if (entries.length < limit) entries.push({ objectId: item });
  }
  if (entries.length === 0) throw new Error('metmuseum-collection-search entries empty');
  return { total: r.total, entries };
}
export function verifyMetmuseumCollectionSearchCatalogDraft(d: MetmuseumCollectionSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'metmuseum-collection-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== METMUSEUM_COLLECTION_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 179) errors.push('totalResults');
  if (!d.totalResultsScope.includes('sunflowers')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.objectId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.objectId) || e.objectId <= 0) errors.push(`field:${e.objectId}`);
    if ('title' in e || 'artist' in e || 'primaryImage' in e) errors.push(`extra-detail:${e.objectId}`);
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
