// 意义引擎第二十五门 UniProt 目录草案核（CMD254·liudi-real-s6ah-1225）
// 侦察真抓:rest.uniprot.org 官方(UniProt Consortium / EMBL-EBI,无 key),
// /uniprotkb/search reviewed:true AND organism_id:9606 size=3;
// 总数取响应头 X-Total-Results=20429,口径为 reviewed 人类条目,
// 非全部 UniProtKB。蛋白质序列/功能域,与前二十四门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface UniprotEntry {
  accession: string; uniprotkbId: string; proteinName: string;
  gene: string; organism: string; taxonId: number; length: number;
}
export interface UniprotCatalogDraft {
  source: 'uniprot'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: UniprotEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UNIPROT_ENDPOINT =
  'https://rest.uniprot.org/uniprotkb/search?query=reviewed:true%20AND%20organism_id:9606&size=3&fields=accession,id,protein_name,gene_primary,organism_name,length,reviewed&format=json';
export const UNIPROT_TOTAL = 20429;
const SHA256_RE = /^[0-9a-f]{64}$/;
const ACCESSION_RE = /^[A-Z0-9]{6,10}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`uniprot ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`uniprot ${w} invalid`);
  return v;
}
export function parseUniprot(jsonText: string, limit = 3): { entries: UniprotEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('uniprot json invalid'); }
  const results = rec(root, 'root').results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('uniprot results missing');
  const seen = new Set<string>(); const entries: UniprotEntry[] = [];
  for (const raw of results.slice(0, limit)) {
    const p = rec(raw, 'results[]');
    if (p.entryType !== 'UniProtKB reviewed (Swiss-Prot)') throw new Error('uniprot entry not reviewed');
    const accession = str(p.primaryAccession, 'primaryAccession');
    if (!ACCESSION_RE.test(accession)) throw new Error('uniprot accession invalid');
    if (seen.has(accession)) throw new Error(`uniprot entry duplicate: ${accession}`);
    seen.add(accession);
    const organism = rec(p.organism, 'organism');
    if (organism.taxonId !== 9606) throw new Error('uniprot taxonId not 9606');
    const proteinName = str(rec(rec(rec(p.proteinDescription, 'proteinDescription').recommendedName, 'recommendedName').fullName, 'fullName').value, 'proteinName');
    const genes = p.genes;
    if (!Array.isArray(genes) || genes.length === 0) throw new Error('uniprot genes missing');
    const gene = str(rec(rec(genes[0], 'genes[0]').geneName, 'geneName').value, 'gene');
    const length = rec(p.sequence, 'sequence').length;
    if (typeof length !== 'number' || !Number.isInteger(length) || length <= 0) throw new Error('uniprot length invalid');
    entries.push({
      accession,
      uniprotkbId: str(p.uniProtkbId, 'uniProtkbId'),
      proteinName, gene,
      organism: str(organism.scientificName, 'scientificName'),
      taxonId: 9606, length,
    });
  }
  return { entries };
}
export function verifyUniprotCatalogDraft(d: UniprotCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'uniprot') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UNIPROT_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== UNIPROT_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('reviewed')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.accession));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ACCESSION_RE.test(e.accession)) errors.push(`accession:${e.accession}`);
    if (!e.uniprotkbId.endsWith('_HUMAN')) errors.push(`id:${e.accession}`);
    if (e.taxonId !== 9606 || e.organism !== 'Homo sapiens') errors.push(`organism:${e.accession}`);
    if (!Number.isInteger(e.length) || e.length <= 0) errors.push(`length:${e.accession}`);
    if (!e.proteinName || !e.gene) errors.push(`name:${e.accession}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
