// 意义引擎第六十八门 CISA 已知被利用漏洞目录草案核（CMD254·liudi-real-s6c3-1225）
// 侦察真抓:CISA 官方 KEV feed(无 key),known_exploited_vulnerabilities.json;
// count 1867 为全目录口径,样本为前三条,非全部条目明细。
// 已知被利用漏洞目录域,与 NVD CVE 详情记录不同域。样本只收
// cveID/vendorProject/product/dateAdded/dueDate/
// knownRansomwareCampaignUse/cwes,不收 vulnerabilityName/
// shortDescription/requiredAction/notes;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
// 候选留痕:Hugging Face datasets 探针 HTTP 200 未选(无总数头)、
// REST Countries v3.1 已弃用错误体如实登记,留痕不绕、不取钥匙。
export interface CisaKevEntry {
  cveID: string; vendorProject: string; product: string;
  dateAdded: string; dueDate: string;
  knownRansomwareCampaignUse: string; cwes: string[];
}
export interface CisaKevCatalogDraft {
  source: 'cisa-kev'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; catalogVersion: string;
  totalResults: number; totalResultsScope: string;
  sampleCount: number; entries: CisaKevEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CISA_KEV_ENDPOINT =
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
const CWE_RE = /^CWE-\d+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cisa-kev ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`cisa-kev ${w} invalid`);
  return v;
}
export function parseCisaKev(
  jsonText: string, limit = 3,
): { total: number; catalogVersion: string; entries: CisaKevEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cisa-kev json invalid'); }
  const r = rec(root, 'root');
  const total = r.count;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('cisa-kev count invalid');
  const catalogVersion = str(r.catalogVersion, 'catalogVersion');
  const rows = r.vulnerabilities;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('cisa-kev entries missing');
  if (rows.length !== total) throw new Error('cisa-kev count mismatch');
  const entries: CisaKevEntry[] = [];
  for (const raw of rows) {
    const v = rec(raw, 'row');
    const cveID = str(v.cveID, 'cveID');
    if (!CVE_RE.test(cveID)) throw new Error(`cisa-kev cveID invalid: ${cveID}`);
    const dateAdded = str(v.dateAdded, 'dateAdded');
    const dueDate = str(v.dueDate, 'dueDate');
    if (!DATE_RE.test(dateAdded) || !DATE_RE.test(dueDate)) throw new Error(`cisa-kev date invalid: ${cveID}`);
    const cwes = v.cwes;
    if (!Array.isArray(cwes) || cwes.some((c) => typeof c !== 'string' || !CWE_RE.test(c))) {
      throw new Error(`cisa-kev cwes invalid: ${cveID}`);
    }
    if (entries.length < limit) {
      entries.push({
        cveID, vendorProject: str(v.vendorProject, 'vendorProject'),
        product: str(v.product, 'product'), dateAdded, dueDate,
        knownRansomwareCampaignUse: str(v.knownRansomwareCampaignUse, 'knownRansomwareCampaignUse'),
        cwes: cwes as string[],
      });
    }
  }
  return { total, catalogVersion, entries };
}
export function verifyCisaKevCatalogDraft(
  d: CisaKevCatalogDraft,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cisa-kev') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CISA_KEV_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!d.catalogVersion) errors.push('catalogVersion');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('full KEV catalog')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.cveID));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CVE_RE.test(e.cveID)) errors.push(`cveID:${e.cveID}`);
    if (!e.vendorProject) errors.push(`vendorProject:${e.cveID}`);
    if (!e.product) errors.push(`product:${e.cveID}`);
    if (!DATE_RE.test(e.dateAdded)) errors.push(`dateAdded:${e.cveID}`);
    if (!DATE_RE.test(e.dueDate)) errors.push(`dueDate:${e.cveID}`);
    if (!e.knownRansomwareCampaignUse) errors.push(`ransomware:${e.cveID}`);
    if (!Array.isArray(e.cwes) || e.cwes.some((c) => !CWE_RE.test(c))) errors.push(`cwes:${e.cveID}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
