// 意义引擎第十四门 Federal Register 联邦公报目录草案核（CMD254·liudi-real-s6u-1225）
// 侦察真抓:Federal Register 官方 API(www.federalregister.gov,美国国家档案馆联邦公报,无 key),
// documents 按 newest 取 3 条。联邦法规/通知/拟议规则域,与前十三门
// (论文/书目/生物医学文献/世界银行/USGS/SEC/财政部/GBIF/PubChem/FEMA/Eurostat/临床试验/openFDA召回)不同域。
// count=10000 疑似检索窗口上限(total_pages=3333),不可靠作全库总数,totalResults=null 不冒充。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,不冒充送判/八维/真读,三者恒 pending。
export interface FederalRegisterEntry {
  documentNumber: string; title: string; type: string;
  publicationDate: string; agencyName: string; agencyId: number;
  agencySlug: string; citation: string; htmlUrl: string;
}
export interface FederalRegisterCatalogDraft {
  source: 'federal-register-documents'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number;
  entries: FederalRegisterEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FEDERALREGISTER_ENDPOINT = 'https://www.federalregister.gov/api/v1/documents.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOCNUM_RE = /^\d{4}-\d{4,6}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CITATION_RE = /^\d+ FR \d+$/;
const TYPES = new Set([
  'Rule', 'Proposed Rule', 'Notice', 'Presidential Document',
  'Sunshine Act Meeting', 'Correction', 'Unknown',
]);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error(`federalregister ${w} not object`);
  }
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`federalregister ${w} missing`);
  return v.trim();
}
export function parseFederalRegisterDocuments(
  jsonText: string, limit = 3,
): FederalRegisterEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('federalregister json invalid'); }
  const results = rec(root, 'root').results;
  if (!Array.isArray(results) || results.length === 0) {
    throw new Error('federalregister results missing');
  }
  const seen = new Set<string>();
  const entries: FederalRegisterEntry[] = [];
  for (const raw of results.slice(0, limit)) {
    const r = rec(raw, 'results[]');
    const documentNumber = str(r.document_number, 'document_number');
    if (!DOCNUM_RE.test(documentNumber)) throw new Error('federalregister document_number invalid');
    if (seen.has(documentNumber)) throw new Error(`federalregister entry duplicate: ${documentNumber}`);
    seen.add(documentNumber);
    const type = str(r.type, 'type');
    if (!TYPES.has(type)) throw new Error('federalregister type invalid');
    const publicationDate = str(r.publication_date, 'publication_date');
    if (!DATE_RE.test(publicationDate) || Number.isNaN(Date.parse(publicationDate))) {
      throw new Error('federalregister publication_date invalid');
    }
    const agencies = r.agencies;
    if (!Array.isArray(agencies) || agencies.length === 0) {
      throw new Error('federalregister agencies missing');
    }
    const agency = rec(agencies[0], 'agencies[0]');
    const agencyId = agency.id;
    if (!Number.isInteger(agencyId) || (agencyId as number) <= 0) {
      throw new Error('federalregister agency id invalid');
    }
    const citation = str(r.citation, 'citation');
    if (!CITATION_RE.test(citation)) throw new Error('federalregister citation invalid');
    const htmlUrl = str(r.html_url, 'html_url');
    if (!htmlUrl.startsWith('https://www.federalregister.gov/documents/')) {
      throw new Error('federalregister html_url invalid');
    }
    entries.push({
      documentNumber,
      title: str(r.title, 'title'),
      type,
      publicationDate,
      agencyName: str(agency.name, 'agency name'),
      agencyId: agencyId as number,
      agencySlug: str(agency.slug, 'agency slug'),
      citation,
      htmlUrl,
    });
  }
  return entries;
}
export function verifyFederalRegisterCatalogDraft(
  d: FederalRegisterCatalogDraft,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'federal-register-documents') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FEDERALREGISTER_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('count=10000')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.documentNumber));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOCNUM_RE.test(e.documentNumber)) errors.push(`documentNumber:${e.documentNumber}`);
    if (!TYPES.has(e.type)) errors.push(`type:${e.documentNumber}`);
    if (!DATE_RE.test(e.publicationDate)) errors.push(`date:${e.documentNumber}`);
    if (!e.title || !e.agencyName || !e.agencySlug) errors.push(`name:${e.documentNumber}`);
    if (!Number.isInteger(e.agencyId) || e.agencyId <= 0) errors.push(`agencyId:${e.documentNumber}`);
    if (!CITATION_RE.test(e.citation)) errors.push(`citation:${e.documentNumber}`);
    if (!e.htmlUrl.startsWith('https://www.federalregister.gov/documents/')) {
      errors.push(`htmlUrl:${e.documentNumber}`);
    }
    if (!e.htmlUrl.includes(`/${e.documentNumber}/`)) errors.push(`url-docnum:${e.documentNumber}`);
  }
  for (let i = 1; i < d.entries.length; i++) {
    if (d.entries[i].publicationDate > d.entries[i - 1].publicationDate) errors.push('date-order');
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
