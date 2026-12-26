// 意义引擎第七十四门 NOAA SWPC 空间天气警报目录草案核（CMD254·liudi-real-s1c7-1225）
// 侦察真抓:NOAA Space Weather Prediction Center 官方 JSON(无 key),
// products/alerts.json;数组长度为当前警报清单口径,样本为前三条,
// 非全部警报明细。空间天气警报域,与 NWS 天气警报、NOAA 潮汐、
// JPL 小行星接近不同域。样本只收 productId/issueDatetime/messageChars,
// 不收 message 正文;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:Open-Meteo 探针 HTTP 200 未选(天气域近 MET Norway),
// 留痕不绕、不取钥匙。
export interface SwpcEntry {
  productId: string; issueDatetime: string; messageChars: number;
}
export interface SwpcCatalogDraft {
  source: 'swpc-alerts'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: SwpcEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SWPC_ENDPOINT = 'https://services.swpc.noaa.gov/products/alerts.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const PRODUCT_RE = /^[A-Z0-9]{3,8}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`swpc ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`swpc ${w} invalid`);
  return v;
}
export function parseSwpc(jsonText: string, limit = 3): { total: number; entries: SwpcEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('swpc json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('swpc entries missing');
  const entries: SwpcEntry[] = [];
  for (const raw of root) {
    const e = rec(raw, 'entry');
    const productId = str(e.product_id, 'product_id');
    if (!PRODUCT_RE.test(productId)) throw new Error(`swpc product_id invalid: ${productId}`);
    const issueDatetime = str(e.issue_datetime, 'issue_datetime');
    if (!DATE_RE.test(issueDatetime)) throw new Error(`swpc date invalid: ${productId}`);
    const message = str(e.message, 'message');
    if (entries.length < limit) entries.push({ productId, issueDatetime, messageChars: message.length });
  }
  return { total: root.length, entries };
}
export function verifySwpcCatalogDraft(d: SwpcCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'swpc-alerts') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SWPC_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('alerts.json')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => `${e.productId}@${e.issueDatetime}`));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!PRODUCT_RE.test(e.productId)) errors.push(`productId:${e.productId}`);
    if (!DATE_RE.test(e.issueDatetime)) errors.push(`date:${e.productId}`);
    if (!Number.isInteger(e.messageChars) || e.messageChars <= 0) errors.push(`messageChars:${e.productId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
