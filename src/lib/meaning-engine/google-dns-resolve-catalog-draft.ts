// 意义引擎第一百八十八门 Google DNS 解析
// 草案核(CMD254·liudi-real-s6k56-1225)
// 侦察真抓:Google Public DNS 官方
// DNS-over-HTTPS JSON API(无 key),
// resolve?name=google.com&type=A;接口未给
// 总数字段 totalResults=null 不垫数,本次
// 实查 Answer 6 条,样本前三非全部明细。
// DNS 解析域,与既有 peeringdb-networks/
// ripestat-announced-prefixes 等不同源,
// 已查实盘 182 件草案避重,避重复门
// 96/138/139/143/145/172。候选留痕:
// StackExchange 400 节流未绕,agify/
// genderize/nationalize 200 留候选未取。
// 样本只收 name/type/TTL/data,不收
// Comment/Question 明细;许可未核、商用
// 不假设,送判/八维/真读恒 pending。
export interface GoogleDnsResolveEntry {
  name: string; type: number; TTL: number; data: string;
}
export interface GoogleDnsResolveCatalogDraft {
  source: 'google-dns-resolve'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: GoogleDnsResolveEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GOOGLE_DNS_RESOLVE_ENDPOINT = 'https://dns.google/resolve?name=google.com&type=A';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseGoogleDnsResolve(payload: unknown, limit = 3): { total: number | null; entries: GoogleDnsResolveEntry[] } {
  const answer = (payload as Record<string, unknown> | null)?.Answer;
  if (!Array.isArray(answer) || answer.length === 0) throw new Error('google-dns-resolve entries empty');
  const entries: GoogleDnsResolveEntry[] = [];
  for (const item of answer) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.type !== 'number' || typeof e.TTL !== 'number' || typeof e.data !== 'string' || !e.data) {
      throw new Error('google-dns-resolve field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, type: e.type, TTL: e.TTL, data: e.data });
  }
  if (entries.length === 0) throw new Error('google-dns-resolve entries empty');
  return { total: null, entries };
}
export function verifyGoogleDnsResolveCatalogDraft(d: GoogleDnsResolveCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'google-dns-resolve') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GOOGLE_DNS_RESOLVE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('6')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.data));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || typeof e.type !== 'number' || typeof e.TTL !== 'number' || !e.data) errors.push(`field:${e.data}`);
    if ('Comment' in e || 'Question' in e) errors.push(`extra-detail:${e.data}`);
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
