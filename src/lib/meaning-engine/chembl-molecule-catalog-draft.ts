// 意义引擎第五十门 ChEMBL 生物活性分子目录草案核（CMD254·liudi-real-s1bf-1225）
// 侦察真抓:EMBL-EBI ChEMBL 官方 API(无 key),/chembl/api/data/molecule.json?limit=3;
// page_meta.total_count=2921148 为 ChEMBL 分子记录总数口径,样本为前三条,
// 非全部 ChEMBL 数据(活性/靶点/测定等不在本门)。生物活性分子域,与第九门
// PubChem 化合物、第二十五门 UniProt 蛋白不同域。pref_name/max_phase 样本为 null 如实登记。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface ChemblEntry {
  id: string; prefName: string | null; moleculeType: string;
  maxPhase: number | null; fullMolformula: string; fullMwt: string;
  alogp: string; heavyAtoms: number;
}
export interface ChemblCatalogDraft {
  source: 'chembl-molecule'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ChemblEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CHEMBL_ENDPOINT = 'https://www.ebi.ac.uk/chembl/api/data/molecule.json?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CHEMBL_ID_RE = /^CHEMBL\d+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`chembl ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`chembl ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`chembl ${w} invalid`);
  return v;
}
export function parseChembl(jsonText: string, limit = 3): { total: number; entries: ChemblEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('chembl json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.molecules) || r.molecules.length === 0) throw new Error('chembl entries missing');
  const meta = rec(r.page_meta, 'page_meta');
  const total = num(meta.total_count, 'page_meta.total_count');
  if (!Number.isInteger(total) || total <= 0) throw new Error('chembl total invalid');
  const entries: ChemblEntry[] = [];
  for (const raw of r.molecules) {
    const it = rec(raw, 'entry');
    const id = str(it.molecule_chembl_id, 'molecule_chembl_id');
    if (!CHEMBL_ID_RE.test(id)) throw new Error(`chembl id invalid: ${id}`);
    const props = rec(it.molecule_properties, 'molecule_properties');
    const heavyAtoms = num(props.heavy_atoms, 'heavy_atoms');
    if (!Number.isInteger(heavyAtoms) || heavyAtoms <= 0) throw new Error('chembl heavy_atoms invalid');
    const prefName = it.pref_name === null ? null : str(it.pref_name, 'pref_name');
    const maxPhase = it.max_phase === null ? null : num(it.max_phase, 'max_phase');
    if (entries.length < limit) entries.push({
      id, prefName, moleculeType: str(it.molecule_type, 'molecule_type'), maxPhase,
      fullMolformula: str(props.full_molformula, 'full_molformula'),
      fullMwt: str(props.full_mwt, 'full_mwt'), alogp: str(props.alogp, 'alogp'), heavyAtoms,
    });
  }
  return { total, entries };
}
export function verifyChemblCatalogDraft(d: ChemblCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'chembl-molecule') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CHEMBL_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('page_meta.total_count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CHEMBL_ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.heavyAtoms) || e.heavyAtoms <= 0) errors.push(`fields:${e.id}`);
    if (!e.moleculeType || !e.fullMolformula || !e.fullMwt || !e.alogp) errors.push(`identity:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
