// 意义引擎第一百三十一门大都会博物馆部门目录草案核
// (CMD254·liudi-real-s1j4-1225)
// 侦察真抓:The Met Collection API(无 key),/public/collection
// /v1/departments;totalResults=19(departments 数组长度口径,
// 样本前三条,非全部部门明细已明标)。博物馆部门目录域,与
// Cleveland Museum/V&A 作品检索不同域。样本只收
// departmentId/displayName,不收作品明细;许可未核、商用
// 不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Quotable 空回复(curl 52/http000)未选不绕。
export interface MetDepartmentEntry {
  departmentId: number; displayName: string;
}
export interface MetDepartmentsCatalogDraft {
  source: 'met-departments'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: MetDepartmentEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MET_DEPARTMENTS_ENDPOINT =
  'https://collectionapi.metmuseum.org/public/collection/v1/departments';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`met-departments ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseMetDepartments(jsonText: string, limit = 3): { total: number; entries: MetDepartmentEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('met-departments json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.departments) || r.departments.length === 0) throw new Error('met-departments departments empty');
  const entries: MetDepartmentEntry[] = [];
  for (const item of r.departments) {
    const e = rec(item, 'entry');
    if (!Number.isInteger(e.departmentId) || (e.departmentId as number) <= 0) throw new Error('met-departments departmentId invalid');
    if (typeof e.displayName !== 'string' || e.displayName.length === 0) throw new Error('met-departments displayName invalid');
    if (entries.length < limit) entries.push({
      departmentId: e.departmentId as number,
      displayName: e.displayName,
    });
  }
  return { total: r.departments.length, entries };
}
export function verifyMetDepartmentsCatalogDraft(d: MetDepartmentsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'met-departments') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MET_DEPARTMENTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('array length')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.departmentId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.departmentId) || e.departmentId <= 0) errors.push(`departmentId:${e.departmentId}`);
    if (typeof e.displayName !== 'string' || e.displayName.length === 0) errors.push(`displayName:${e.departmentId}`);
    if (Object.keys(e).length !== 2) errors.push(`extra-detail:${e.departmentId}`);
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
