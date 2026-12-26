// 意义引擎第一百五十三门 SSB 挪威统计局主题目录草案核
// (CMD254·liudi-real-s1m8-1225)
// 侦察真抓:Statistics Norway 官方 Statbank API(无 key),
// /api/v0/en/table;接口返回主题数组未给总数,
// totalResults=null 不垫数(返回 23 行主题清单口径,
// 非全部统计表),样本前三条非全部明细。挪威官方
// 统计主题目录域,与既有 ONS/Eurostat/IMF/WorldBank
// 不同源。样本只收 id/type/text,不收下级表/变量/
// 数值明细;许可未核、商用不假设,送判/八维/真读
// 恒 pending。候选 Openverse 429、Jikan/SpaceX/
// Quotable 连接失败、Semantic Scholar 429、
// Statbank.dk 连接失败,均未绕、如实留痕。
export interface SsbEntry {
  id: string; type: string; text: string;
}
export interface SsbCatalogDraft {
  source: 'ssb-subjects'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: SsbEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SSB_ENDPOINT = 'https://data.ssb.no/api/v0/en/table';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ssb ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ssb ${w} invalid`);
  return v;
}
export function parseSsb(jsonText: string, limit = 3): { total: number | null; entries: SsbEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ssb json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('ssb results empty');
  const entries: SsbEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'subject');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'),
      type: str(e.type, 'type'),
      text: str(e.text, 'text'),
    });
  }
  return { total: null, entries };
}
export function verifySsbCatalogDraft(d: SsbCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ssb-subjects') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SSB_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.type || !e.text) errors.push(`field:${e.id}`);
    if ('variables' in e || 'values' in e || 'children' in e) errors.push(`extra-detail:${e.id}`);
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
