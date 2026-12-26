// 意义引擎第六十四门 Ensembl 物种清单目录草案核（CMD254·liudi-real-s1bv-1225）
// 侦察真抓:Ensembl 官方 REST API(无 key),info/species;
// species 数组长度 356 为该清单口径,样本为前三条,非全部物种明细展开。
// 基因组物种/组装目录域,与 UniProt 蛋白、ChEMBL 分子、GBIF 产出、
// Catalogue of Life 数据集不同域。样本只收 name/displayName/assembly/
// taxonId/division/release,不收 aliases/groups 长表;许可未核、商用
// 不假设,送判/八维/真读恒 pending。
// 候选 data.gov CKAN 探针 HTTP 404、ECB Data API 探针 HTTP 400,
// 留痕不绕、不取钥匙。
export interface EnsemblSpeciesEntry {
  name: string; displayName: string; assembly: string;
  taxonId: string; division: string; release: number;
}
export interface EnsemblSpeciesCatalogDraft {
  source: 'ensembl-species'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: EnsemblSpeciesEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ENSEMBL_SPECIES_ENDPOINT = 'https://rest.ensembl.org/info/species?content-type=application/json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NAME_RE = /^[a-z0-9_]+$/;
const TAXON_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ensembl-species ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ensembl-species ${w} invalid`);
  return v;
}
export function parseEnsemblSpecies(jsonText: string, limit = 3): { total: number; entries: EnsemblSpeciesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ensembl-species json invalid'); }
  const species = rec(root, 'root').species;
  if (!Array.isArray(species) || species.length === 0) throw new Error('ensembl-species entries missing');
  const entries: EnsemblSpeciesEntry[] = [];
  for (const raw of species) {
    const s = rec(raw, 'species');
    const name = str(s.name, 'name');
    if (!NAME_RE.test(name)) throw new Error(`ensembl-species name invalid: ${name}`);
    const taxonId = str(s.taxon_id, 'taxon_id');
    if (!TAXON_RE.test(taxonId)) throw new Error(`ensembl-species taxon_id invalid: ${name}`);
    if (typeof s.release !== 'number' || !Number.isInteger(s.release) || s.release <= 0) throw new Error(`ensembl-species release invalid: ${name}`);
    if (entries.length < limit) {
      entries.push({
        name, displayName: str(s.display_name, 'display_name'),
        assembly: str(s.assembly, 'assembly'), taxonId,
        division: str(s.division, 'division'), release: s.release,
      });
    }
  }
  return { total: species.length, entries };
}
export function verifyEnsemblSpeciesCatalogDraft(d: EnsemblSpeciesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ensembl-species') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ENSEMBL_SPECIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('info/species list')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.name));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!NAME_RE.test(e.name)) errors.push(`name:${e.name}`);
    if (!e.displayName) errors.push(`displayName:${e.name}`);
    if (!e.assembly) errors.push(`assembly:${e.name}`);
    if (!TAXON_RE.test(e.taxonId)) errors.push(`taxonId:${e.name}`);
    if (!e.division) errors.push(`division:${e.name}`);
    if (!Number.isInteger(e.release) || e.release <= 0) errors.push(`release:${e.name}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
