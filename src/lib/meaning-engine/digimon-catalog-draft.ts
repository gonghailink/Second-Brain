// 意义引擎第二百零二门 Digimon 数码兽目录
// 草案核(CMD254·liudi-real-s2m67-1225)
// 侦察真抓:Digimon API(无 key),digimon
// 裸数组 JSON;接口未给总数字段
// totalResults=null 不垫数,本次实查
// 数组长 209(抓取口径),样本前三
// 非全部明细。数码兽目录域,与既有
// pokeapi-pokemon、rickandmorty-
// characters、disney-characters、
// ghibli-films、mangadex-manga 等
// 不同源,已查实盘 195 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 name/level,不收 img
// 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface DigimonEntry {
  name: string; level: string;
}
export interface DigimonCatalogDraft {
  source: 'digimon'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DigimonEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DIGIMON_ENDPOINT = 'https://digimon-api.vercel.app/api/digimon';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDigimon(payload: unknown, limit = 3): { total: number | null; entries: DigimonEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('digimon entries empty');
  const entries: DigimonEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.level !== 'string' || !e.level) {
      throw new Error('digimon field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, level: e.level });
    else break;
  }
  if (entries.length === 0) throw new Error('digimon entries empty');
  return { total: null, entries };
}
export function verifyDigimonCatalogDraft(d: DigimonCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'digimon') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DIGIMON_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('209')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.name));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.level) errors.push(`field:${e.name}`);
    if ('img' in e) errors.push(`extra-detail:${e.name}`);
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
