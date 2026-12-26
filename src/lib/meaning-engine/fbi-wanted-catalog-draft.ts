// 意义引擎第一百九十七门 FBI Wanted 名单
// 草案核(CMD254·liudi-real-s6k68-1225)
// 侦察真抓:FBI Wanted API(无 key),list
// 分页 JSON;total=1293 为名单集合口径
// totalResults=1293 明标、非全部明细,
// 本次实查返回 3 条,样本前三非全部明细。
// FBI 通缉名单域,与既有 cisa-kev、
// nvd-cve、cfpb-complaints、uk-police 等
// 不同源,已查实盘 191 件草案避重,避
// 重复门 96/138/139/143/145/172。样本
// 只收 uid/title/status,不收 dates_of_birth_used/
// caution/reward_text 等个人明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface FbiWantedEntry {
  uid: string; title: string; status: string;
}
export interface FbiWantedCatalogDraft {
  source: 'fbi-wanted'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: FbiWantedEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FBI_WANTED_ENDPOINT = 'https://api.fbi.gov/wanted/v1/list?pageSize=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseFbiWanted(payload: unknown, limit = 3): { total: number | null; entries: FbiWantedEntry[] } {
  const p = payload as { total?: unknown; items?: unknown };
  if (!p || !Array.isArray(p.items) || p.items.length === 0) throw new Error('fbi-wanted entries empty');
  const entries: FbiWantedEntry[] = [];
  for (const item of p.items) {
    const e = item as Record<string, unknown>;
    if (typeof e.uid !== 'string' || !e.uid || typeof e.title !== 'string' || !e.title || typeof e.status !== 'string' || !e.status) {
      throw new Error('fbi-wanted field invalid');
    }
    if (entries.length < limit) entries.push({ uid: e.uid, title: e.title, status: e.status });
  }
  if (entries.length === 0) throw new Error('fbi-wanted entries empty');
  return { total: typeof p.total === 'number' ? p.total : null, entries };
}
export function verifyFbiWantedCatalogDraft(d: FbiWantedCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'fbi-wanted') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FBI_WANTED_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 1293) errors.push('totalResults');
  if (!d.totalResultsScope.includes('1293')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.uid));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.uid || !e.title || !e.status) errors.push(`field:${e.uid}`);
    if ('dates_of_birth_used' in e || 'caution' in e || 'reward_text' in e) errors.push(`extra-detail:${e.uid}`);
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
