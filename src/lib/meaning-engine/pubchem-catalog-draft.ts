// 意义引擎第九门 PubChem 目录草案核（CMD254·liudi-real-s3m-1225）
// 侦察真抓:PubChem 官方 PUG REST(pubchem.ncbi.nlm.nih.gov,NIH/NCBI,无 key),
// cid 2244/2519/5793 三化合物 property 表(Title/分子式/分子量/IUPAC 名)。
// 该查询不返回全库总数,totalResults=null 不冒充;许可未核,商用不假设。
// 本文件只做真样本解析+草案卡校验,不冒充送判/八维/真读;三者恒 pending。
export interface PubchemCompoundEntry {
  cid: number; title: string; molecularFormula: string;
  molecularWeight: string; iupacName: string;
}
export interface PubchemCatalogDraft {
  source: 'pubchem-compound'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number;
  entries: PubchemCompoundEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PUBCHEM_ENDPOINT =
  'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244,2519,5793/property/Title,MolecularFormula,MolecularWeight,IUPACName/JSON';
const SHA256_RE = /^[0-9a-f]{64}$/;
const FORMULA_RE = /^([A-Z][a-z]?\d*)+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`pubchem ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`pubchem ${w} missing`);
  return v.trim();
}
export function parsePubchemCompounds(jsonText: string, limit = 3): PubchemCompoundEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('pubchem json invalid'); }
  const table = rec(rec(root, 'root').PropertyTable, 'PropertyTable');
  if (!Array.isArray(table.Properties) || table.Properties.length === 0) {
    throw new Error('pubchem Properties missing');
  }
  const seen = new Set<number>();
  const entries: PubchemCompoundEntry[] = [];
  for (const raw of table.Properties.slice(0, limit)) {
    const x = rec(raw, 'Properties[]');
    if (typeof x.CID !== 'number' || !Number.isInteger(x.CID) || x.CID <= 0) {
      throw new Error('pubchem CID invalid');
    }
    if (seen.has(x.CID)) throw new Error(`pubchem entry duplicate: ${x.CID}`);
    seen.add(x.CID);
    const molecularFormula = str(x.MolecularFormula, 'MolecularFormula');
    if (!FORMULA_RE.test(molecularFormula)) throw new Error('pubchem formula invalid');
    const molecularWeight = str(x.MolecularWeight, 'MolecularWeight');
    if (!/^\d+(\.\d+)?$/.test(molecularWeight) || Number(molecularWeight) <= 0) {
      throw new Error('pubchem weight invalid');
    }
    entries.push({
      cid: x.CID,
      title: str(x.Title, 'Title'),
      molecularFormula,
      molecularWeight,
      iupacName: str(x.IUPACName, 'IUPACName'),
    });
  }
  return entries;
}
export function verifyPubchemCatalogDraft(d: PubchemCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'pubchem-compound') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PUBCHEM_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('not-returned')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const cids = new Set(d.entries.map((e) => e.cid));
  if (cids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.cid) || e.cid <= 0) errors.push(`cid:${e.cid}`);
    if (!FORMULA_RE.test(e.molecularFormula)) errors.push(`formula:${e.cid}`);
    if (!(Number(e.molecularWeight) > 0)) errors.push(`weight:${e.cid}`);
    if (!e.title || !e.iupacName) errors.push(`name:${e.cid}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
