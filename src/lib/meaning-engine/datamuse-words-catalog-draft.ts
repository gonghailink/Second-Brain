// 意义引擎第一百一十三门 Datamuse 词义关联目录草案核
// (CMD254·liudi-real-s2h2-1225)
// 侦察真抓:Datamuse API words(无 key),ml=climate&max=3;
// 接口未给总数,totalResults=null 诚实不垫数,样本为返回三条,
// 非全部关联词明细。词义关联域,与 Wikipedia 检索、Wikidata、
// HN Algolia 检索不同域。样本只收 word/score,不收 tags;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:CatFact breeds 探针 HTTP200 未选、
// Open-Meteo geocoding 探针 HTTP200 未选,均未绕。
export interface DatamuseWordEntry { word: string; score: number; }
export interface DatamuseWordsCatalogDraft {
  source: 'datamuse-words'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: DatamuseWordEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DATAMUSE_WORDS_ENDPOINT = 'https://api.datamuse.com/words?ml=climate&max=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`datamuse-words ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseDatamuseWords(jsonText: string, limit = 3): { total: null; entries: DatamuseWordEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('datamuse-words json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('datamuse-words results missing');
  const entries: DatamuseWordEntry[] = [];
  for (const raw of root) {
    const c = rec(raw, 'word');
    if (typeof c.word !== 'string' || c.word.length === 0) throw new Error('datamuse-words word invalid');
    if (!Number.isInteger(c.score) || (c.score as number) < 0) throw new Error('datamuse-words score invalid');
    if (entries.length < limit) entries.push({ word: c.word as string, score: c.score as number });
  }
  return { total: null, entries };
}
export function verifyDatamuseWordsCatalogDraft(d: DatamuseWordsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'datamuse-words') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DATAMUSE_WORDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Datamuse API')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const words = new Set(d.entries.map((e) => e.word));
  if (words.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.word) errors.push(`word:${e.word}`);
    if (!Number.isInteger(e.score) || e.score < 0) errors.push(`score:${e.word}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
