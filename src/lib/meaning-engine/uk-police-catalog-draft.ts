// 意义引擎第三十门 UK Police 目录草案核（CMD254·liudi-real-s2ag-1225）
// 侦察真抓:data.police.uk 官方(英国警务开放数据,无 key),/api/forces;
// 总数=响应数组长度 44,口径为该接口返回的警队清单,非全部英国警务数据/犯罪记录。
// 英国警队域,与前二十九门(至 iTunes 音乐)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface UkPoliceEntry { id: string; name: string; }
export interface UkPoliceCatalogDraft {
  source: 'uk-police'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: UkPoliceEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UK_POLICE_ENDPOINT = 'https://data.police.uk/api/forces';
export const UK_POLICE_TOTAL = 44;
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z]+(?:-[a-z]+)*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`uk-police ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`uk-police ${w} invalid`);
  return v;
}
export function parseUkPolice(jsonText: string, limit = 3): { total: number; entries: UkPoliceEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('uk-police json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('uk-police data missing');
  const seen = new Set<string>(); const entries: UkPoliceEntry[] = [];
  for (const raw of root) {
    const p = rec(raw, 'data[]');
    const id = str(p.id, 'id');
    if (!ID_RE.test(id)) throw new Error('uk-police id invalid');
    if (seen.has(id)) throw new Error(`uk-police entry duplicate: ${id}`);
    seen.add(id);
    if (entries.length < limit) entries.push({ id, name: str(p.name, 'name') });
    else str(p.name, 'name');
  }
  return { total: root.length, entries };
}
export function verifyUkPoliceCatalogDraft(d: UkPoliceCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'uk-police') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UK_POLICE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== UK_POLICE_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('forces')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
