// 意义引擎第一百九十八门 EmojiHub 表情目录
// 草案核(CMD254·liudi-real-s1m61-1225)
// 侦察真抓:EmojiHub API(无 key),api/all 裸
// 数组 JSON;接口未给总数字段,totalResults=null
// 不垫数,本次实查返回 1791 条,样本前三非全部
// 明细。表情符号目录域,与既有 dictionaryapi-
// entries、datamuse-words、poetrydb-authors 等
// 不同源,已查实盘草案避重,避重复门
// 96/138/139/143/145/172。候选 SpaceX API
// 连接超时、Le Système Solaire 401 须 key、
// Open Notify 空回复均未绕行。样本只收
// name/unicode,不收 category/group/htmlCode
// 明细;许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface EmojihubEntry {
  name: string; unicode: string;
}
export interface EmojihubCatalogDraft {
  source: 'emojihub'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: EmojihubEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EMOJIHUB_ENDPOINT = 'https://emojihub.yurace.pro/api/all';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UNICODE_RE = /^U\+[0-9A-F]+$/;
export function parseEmojihub(payload: unknown, limit = 3): { total: number | null; entries: EmojihubEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('emojihub entries empty');
  const entries: EmojihubEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    const uni = Array.isArray(e.unicode) ? e.unicode[0] : undefined;
    if (typeof e.name !== 'string' || !e.name || typeof uni !== 'string' || !UNICODE_RE.test(uni)) {
      throw new Error('emojihub field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, unicode: uni });
  }
  if (entries.length === 0) throw new Error('emojihub entries empty');
  return { total: null, entries };
}
export function verifyEmojihubCatalogDraft(d: EmojihubCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'emojihub') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EMOJIHUB_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('bare-array')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.unicode));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !UNICODE_RE.test(e.unicode)) errors.push(`field:${e.unicode}`);
    if ('category' in e || 'group' in e || 'htmlCode' in e) errors.push(`extra-detail:${e.unicode}`);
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
