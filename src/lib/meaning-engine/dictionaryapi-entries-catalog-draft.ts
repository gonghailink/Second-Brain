// 意义引擎第一百一十七门 DictionaryAPI 词条释义目录草案核
// (CMD254·liudi-real-s6h8-1225)
// 侦察真抓:DictionaryAPI entries API(无 key),word=set;
// totalResults 5 为返回词条数组长度口径,样本为前三条,非全部释义明细。
// 词条释义目录域,与 Datamuse 词义关联、Wikipedia 检索、
// Wikidata 实体不同域。
// 样本只收 word/phonetic/meaningCount/partOfSpeech/definitionCount/
// firstDefinition,不收 phonetics 音频/synonyms/antonyms/example/sourceUrls;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Open-Meteo geocoding 探针 HTTP200 未选(并行第一百一十六门已选)、
// Quotable quotes 探针空回复未选,均未绕。
export interface DictionaryApiEntry {
  word: string; phonetic: string; meaningCount: number;
  partOfSpeech: string; definitionCount: number; firstDefinition: string;
}
export interface DictionaryApiEntriesCatalogDraft {
  source: 'dictionaryapi-entries'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DictionaryApiEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DICTIONARYAPI_ENTRIES_ENDPOINT = 'https://api.dictionaryapi.dev/api/v2/entries/en/set';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`dictionaryapi-entries ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseDictionaryApiEntries(jsonText: string, limit = 3): { total: number; entries: DictionaryApiEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('dictionaryapi-entries json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('dictionaryapi-entries entries missing');
  const entries: DictionaryApiEntry[] = [];
  for (const raw of root) {
    const e = rec(raw, 'entry');
    if (typeof e.word !== 'string' || e.word.length === 0) throw new Error('dictionaryapi-entries word invalid');
    if (typeof e.phonetic !== 'string' || e.phonetic.length === 0) throw new Error('dictionaryapi-entries phonetic invalid');
    if (!Array.isArray(e.meanings) || e.meanings.length === 0) throw new Error('dictionaryapi-entries meanings missing');
    const m = rec(e.meanings[0], 'meaning');
    if (typeof m.partOfSpeech !== 'string' || m.partOfSpeech.length === 0) throw new Error('dictionaryapi-entries partOfSpeech invalid');
    if (!Array.isArray(m.definitions) || m.definitions.length === 0) throw new Error('dictionaryapi-entries definitions missing');
    const d0 = rec(m.definitions[0], 'definition');
    if (typeof d0.definition !== 'string' || d0.definition.length === 0) throw new Error('dictionaryapi-entries definition invalid');
    if (entries.length < limit) entries.push({
      word: e.word as string, phonetic: e.phonetic as string,
      meaningCount: e.meanings.length, partOfSpeech: m.partOfSpeech as string,
      definitionCount: m.definitions.length, firstDefinition: d0.definition as string,
    });
  }
  return { total: root.length, entries };
}
export function verifyDictionaryApiEntriesCatalogDraft(d: DictionaryApiEntriesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'dictionaryapi-entries') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DICTIONARYAPI_ENTRIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('DictionaryAPI')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.partOfSpeech}:${e.firstDefinition}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.word) errors.push(`word:${e.word}`);
    if (!e.phonetic) errors.push(`phonetic:${e.word}`);
    if (!Number.isInteger(e.meaningCount) || e.meaningCount <= 0) errors.push(`meaningCount:${e.word}`);
    if (!e.partOfSpeech) errors.push(`partOfSpeech:${e.word}`);
    if (!Number.isInteger(e.definitionCount) || e.definitionCount <= 0) errors.push(`definitionCount:${e.word}`);
    if (!e.firstDefinition) errors.push(`firstDefinition:${e.word}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
