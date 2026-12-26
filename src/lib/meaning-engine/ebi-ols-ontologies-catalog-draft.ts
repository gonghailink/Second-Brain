// 意义引擎第六十五门 EBI OLS 本体注册表目录草案核（CMD254·liudi-real-s6bz-1225）
// 侦察真抓:EBI OLS4 官方 API(无 key),ontologies?size=3;
// page.totalElements 296 为本体注册表清单口径,样本为第一页三条,
// 非全部本体明细展开。语义本体注册表域,与 Wikidata 实体、
// Catalogue of Life 分类数据集、Ensembl 物种清单、ROR 机构不同域。
// 样本只收 ontologyId/title/preferredPrefix/version/status/homepage,
// 不收 description 长文与 fileLocation;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
// 候选 Zenodo/Dryad/V&A 探针均 HTTP 200,因研究记录/数据集/博物馆
// 域与既有门较近未选用,留痕不绕、不取钥匙。
export interface EbiOlsOntologyEntry {
  ontologyId: string; title: string; preferredPrefix: string;
  version: string | null; status: string; homepage: string;
}
export interface EbiOlsOntologiesCatalogDraft {
  source: 'ebi-ols-ontologies'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: EbiOlsOntologyEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EBI_OLS_ONTOLOGIES_ENDPOINT = 'https://www.ebi.ac.uk/ols4/api/ontologies?size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ONTOLOGY_ID_RE = /^[a-z0-9_-]+$/;
const PREFIX_RE = /^[A-Za-z0-9_-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ebi-ols-ontologies ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ebi-ols-ontologies ${w} invalid`);
  return v;
}
export function parseEbiOlsOntologies(jsonText: string, limit = 3): { total: number; entries: EbiOlsOntologyEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ebi-ols-ontologies json invalid'); }
  const page = rec(rec(root, 'root').page, 'page');
  if (typeof page.totalElements !== 'number' || !Number.isInteger(page.totalElements) || page.totalElements <= 0) throw new Error('ebi-ols-ontologies totalElements invalid');
  const ontologies = rec(rec(root, 'root')._embedded, '_embedded').ontologies;
  if (!Array.isArray(ontologies) || ontologies.length === 0) throw new Error('ebi-ols-ontologies entries missing');
  const entries: EbiOlsOntologyEntry[] = [];
  for (const raw of ontologies) {
    const o = rec(raw, 'ontology');
    const ontologyId = str(o.ontologyId, 'ontologyId');
    if (!ONTOLOGY_ID_RE.test(ontologyId)) throw new Error(`ebi-ols-ontologies ontologyId invalid: ${ontologyId}`);
    const config = rec(o.config, 'config');
    const preferredPrefix = str(config.preferredPrefix, 'preferredPrefix');
    if (!PREFIX_RE.test(preferredPrefix)) throw new Error(`ebi-ols-ontologies preferredPrefix invalid: ${ontologyId}`);
    const version = config.version === null || config.version === undefined ? null : str(config.version, 'version');
    if (entries.length < limit) {
      entries.push({
        ontologyId, title: str(config.title, 'title'), preferredPrefix,
        version, status: str(o.status, 'status'), homepage: str(config.homepage, 'homepage'),
      });
    }
  }
  return { total: page.totalElements, entries };
}
export function verifyEbiOlsOntologiesCatalogDraft(d: EbiOlsOntologiesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ebi-ols-ontologies') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EBI_OLS_ONTOLOGIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('page.totalElements ontologies registry')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.ontologyId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ONTOLOGY_ID_RE.test(e.ontologyId)) errors.push(`ontologyId:${e.ontologyId}`);
    if (!e.title) errors.push(`title:${e.ontologyId}`);
    if (!PREFIX_RE.test(e.preferredPrefix)) errors.push(`preferredPrefix:${e.ontologyId}`);
    if (e.version !== null && !e.version) errors.push(`version:${e.ontologyId}`);
    if (!e.status) errors.push(`status:${e.ontologyId}`);
    if (!e.homepage.startsWith('http')) errors.push(`homepage:${e.ontologyId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
