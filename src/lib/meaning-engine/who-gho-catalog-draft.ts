// 意义引擎第二十三门 WHO GHO 全球卫生观察站目录草案核（CMD254·liudi-real-s1ad-1225）
// 侦察真抓:ghoapi.azureedge.net 官方(世界卫生组织 WHO Global Health Observatory OData API,无 key),
// Indicator?$count=true&$top=3&$filter=Language eq 'EN';@odata.count=3099 为英文指标口径,
// 非全部语言/全部 WHO 数据。全球卫生指标域,与前二十二门不同域(CDC 为美国死亡统计)。
// 样本 3 条中 2 条 IndicatorName 明标 Archived,不冒充现行指标;许可未核,商用不假设;
// 只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface WhoGhoEntry {
  indicatorCode: string; indicatorName: string; language: string;
}
export interface WhoGhoCatalogDraft {
  source: 'who-gho'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: WhoGhoEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WHO_GHO_ENDPOINT = "https://ghoapi.azureedge.net/api/Indicator?$count=true&$top=3&$filter=Language%20eq%20'EN'&$select=IndicatorCode,IndicatorName,Language";
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[A-Za-z0-9_-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`who-gho ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`who-gho ${w} missing`);
  return v.trim();
}
export function parseWhoGho(jsonText: string, limit = 3): { totalResults: number; entries: WhoGhoEntry[] } {
  let root: Record<string, unknown>;
  try { root = rec(JSON.parse(jsonText), 'root'); } catch { throw new Error('who-gho json invalid'); }
  const totalResults = root['@odata.count'];
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults) || totalResults <= 0) throw new Error('who-gho count missing');
  if (!Array.isArray(root.value) || root.value.length === 0) throw new Error('who-gho value missing');
  const seen = new Set<string>(); const entries: WhoGhoEntry[] = [];
  for (const raw of root.value.slice(0, limit)) {
    const p = rec(raw, 'value[]');
    const indicatorCode = str(p.IndicatorCode, 'IndicatorCode');
    if (!CODE_RE.test(indicatorCode)) throw new Error('who-gho IndicatorCode invalid');
    if (seen.has(indicatorCode)) throw new Error(`who-gho entry duplicate: ${indicatorCode}`);
    seen.add(indicatorCode);
    const language = str(p.Language, 'Language');
    if (language !== 'EN') throw new Error('who-gho Language invalid');
    entries.push({ indicatorCode, indicatorName: str(p.IndicatorName, 'IndicatorName'), language });
  }
  return { totalResults, entries };
}
export function verifyWhoGhoCatalogDraft(d: WhoGhoCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'who-gho') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WHO_GHO_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 3099) errors.push('totalResults');
  if (!d.totalResultsScope.includes('EN')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.indicatorCode));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.indicatorCode)) errors.push(`code:${e.indicatorCode}`);
    if (e.language !== 'EN') errors.push(`language:${e.indicatorCode}`);
    if (!e.indicatorName) errors.push(`identity:${e.indicatorCode}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
