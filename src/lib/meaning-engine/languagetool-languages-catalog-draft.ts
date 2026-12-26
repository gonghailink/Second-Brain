// 意义引擎第二百零一门 LanguageTool
// 语言目录草案核(CMD254·liudi-real-s1m65-1225)
// 侦察真抓:LanguageTool API(无 key),
// languages 裸数组 JSON;接口未给总数
// 字段 totalResults=null 不垫数,本次
// 实查数组长 62(抓取口径),样本前三
// 非全部明细。校对语言目录域,与既有
// dictionaryapi-entries、datamuse-words、
// poetrydb-authors 等不同源,已查实盘
// 196 件草案避重,避重复门
// 96/138/139/143/145/172。样本只收
// name/code/longCode;许可未核、商用
// 不假设,送判/八维/真读恒 pending。
export interface LanguagetoolLanguageEntry {
  name: string; code: string; longCode: string;
}
export interface LanguagetoolLanguagesCatalogDraft {
  source: 'languagetool-languages'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: LanguagetoolLanguageEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const LANGUAGETOOL_LANGUAGES_ENDPOINT = 'https://api.languagetool.org/v2/languages';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseLanguagetoolLanguages(payload: unknown, limit = 3): { total: number | null; entries: LanguagetoolLanguageEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('languagetool-languages entries empty');
  const entries: LanguagetoolLanguageEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.code !== 'string' || !e.code || typeof e.longCode !== 'string' || !e.longCode) {
      throw new Error('languagetool-languages field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, code: e.code, longCode: e.longCode });
    else break;
  }
  if (entries.length === 0) throw new Error('languagetool-languages entries empty');
  return { total: null, entries };
}
export function verifyLanguagetoolLanguagesCatalogDraft(d: LanguagetoolLanguagesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'languagetool-languages') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== LANGUAGETOOL_LANGUAGES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('62')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.longCode));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.code || !e.longCode) errors.push(`field:${e.longCode}`);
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
