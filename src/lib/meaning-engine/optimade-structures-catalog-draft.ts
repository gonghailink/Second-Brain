// 意义引擎第二百一十五门 Materials Project OPTIMADE 晶体结构目录
// 草案核(CMD254·liudi-real-s6k92-1225)
// 侦察真抓:Materials Project OPTIMADE API(无 key)
// v1/structures?page_limit=3
// meta.data_available=154387 为接口给的结构总数口径,
// page_limit=3 是查询量,样本前三非全部明细。
// 晶体结构目录域,与既有 chembl-molecule、pubchem、
// rcsb-pdb-entries、cern-opendata-records 等不同源,
// 已查实盘 209 件草案避重,
// 避重复门 96/138/139/143/145/172;
// 候选 openbrewerydb 403、rijksmuseum 404、
// harvardartmuseums 401、smithsonian 403、europeana 401、
// openverse 429、thecatapi 403、opendatasoft 404、
// data.gov.au 503、statbank 空回复、bybit 403、
// thesportsdb 403、amiibo 404、pokemontcg 500、
// conceptnet 502、patentsview 空回复、openaq 401 未绕行。
// 样本只收 structureId/formulaReduced/nelements/elements,
// 不收 lattice_vectors/cartesian_site_positions/species 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface OptimadeStructuresEntry {
  structureId: string;
  formulaReduced: string;
  nelements: number;
  elements: string[];
}
export interface OptimadeStructuresCatalogDraft {
  source: 'optimade-structures'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: OptimadeStructuresEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPTIMADE_STRUCTURES_ENDPOINT = 'https://optimade.materialsproject.org/v1/structures?page_limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseOptimadeStructures(payload: unknown, limit = 3): { total: number | null; entries: OptimadeStructuresEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const data = root?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('optimade-structures entries empty');
  const entries: OptimadeStructuresEntry[] = [];
  for (const item of data) {
    const r = item as Record<string, unknown>;
    const a = r?.attributes as Record<string, unknown> | undefined;
    if (typeof r?.id !== 'string' || !r.id) throw new Error('optimade-structures field invalid');
    if (typeof a?.chemical_formula_reduced !== 'string' || !a.chemical_formula_reduced) throw new Error('optimade-structures field invalid');
    if (typeof a?.nelements !== 'number') throw new Error('optimade-structures field invalid');
    if (!Array.isArray(a?.elements) || a.elements.length === 0 || !a.elements.every((e) => typeof e === 'string' && e)) throw new Error('optimade-structures field invalid');
    if (entries.length < limit) entries.push({ structureId: r.id, formulaReduced: a.chemical_formula_reduced, nelements: a.nelements, elements: a.elements as string[] });
    else break;
  }
  if (entries.length === 0) throw new Error('optimade-structures entries empty');
  const meta = root?.meta as Record<string, unknown> | undefined;
  return { total: typeof meta?.data_available === 'number' ? meta.data_available : null, entries };
}
export function verifyOptimadeStructuresCatalogDraft(d: OptimadeStructuresCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'optimade-structures') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPTIMADE_STRUCTURES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 154387) errors.push('totalResults');
  if (!d.totalResultsScope.includes('data_available')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.structureId));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.structureId || !e.formulaReduced || !e.nelements || !Array.isArray(e.elements) || e.elements.length !== e.nelements) errors.push(`field:${e.structureId}`);
    if ('lattice_vectors' in e || 'cartesian_site_positions' in e || 'species' in e) errors.push(`extra-detail:${e.structureId}`);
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
