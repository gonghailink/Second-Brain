// 意义引擎第五十三门 ORCID 研究者识别码 expanded-search 目录草案核（CMD254·liudi-real-s6bj-1225）
// 侦察真抓:ORCID 官方 Public API(无 key),/v3.0/expanded-search/?q=affiliation-org-name:"University of Oxford"&rows=3&start=0;
// num-found=55584 为该机构名查询口径,样本为前三条,非全部 ORCID 记录。
// 研究者识别码注册域,与 GLEIF 法人识别码、SEC 上市公司申报不同域。样本不收邮箱;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface OrcidEntry {
  orcidId: string; givenNames: string; familyNames: string;
  institutionNames: string[];
}
export interface OrcidCatalogDraft {
  source: 'orcid-expanded-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OrcidEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ORCID_ENDPOINT = 'https://pub.orcid.org/v3.0/expanded-search/?q=affiliation-org-name:%22University%20of%20Oxford%22&rows=3&start=0';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ORCID_RE = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`orcid ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`orcid ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`orcid ${w} invalid`);
  return v;
}
export function parseOrcid(jsonText: string, limit = 3): { total: number; entries: OrcidEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('orcid json invalid'); }
  const r = rec(root, 'root');
  const raw = r['expanded-result'];
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('orcid entries missing');
  const total = num(r['num-found'], 'num-found');
  if (!Number.isInteger(total) || total <= 0) throw new Error('orcid total invalid');
  const entries: OrcidEntry[] = [];
  for (const item of raw) {
    const a = rec(item, 'entry');
    const orcidId = str(a['orcid-id'], 'orcid-id');
    if (!ORCID_RE.test(orcidId)) throw new Error(`orcid id invalid: ${orcidId}`);
    const inst = a['institution-name'];
    if (!Array.isArray(inst) || inst.length === 0) throw new Error('orcid institution-name missing');
    if (entries.length < limit) entries.push({
      orcidId,
      givenNames: str(a['given-names'], 'given-names'),
      familyNames: str(a['family-names'], 'family-names'),
      institutionNames: inst.map((x) => str(x, 'institution-name[]')),
    });
  }
  return { total, entries };
}
export function verifyOrcidCatalogDraft(d: OrcidCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'orcid-expanded-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ORCID_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('num-found')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.orcidId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ORCID_RE.test(e.orcidId)) errors.push(`orcidId:${e.orcidId}`);
    if (!e.givenNames || !e.familyNames) errors.push(`identity:${e.orcidId}`);
    if (!Array.isArray(e.institutionNames) || e.institutionNames.length === 0
      || e.institutionNames.some((x) => !x)) errors.push(`institution:${e.orcidId}`);
    if ('email' in e) errors.push(`email:${e.orcidId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
