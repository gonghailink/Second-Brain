// 意义引擎第一百二十八门 NY Fed 参考利率目录草案核
// (CMD254·liudi-real-s2j4-1225)
// 侦察真抓:纽约联邦储备银行 Markets API(无 key),
// /api/rates/all/latest.json;totalResults=6(refRates
// 数组长度、latest 口径,样本前三条,非全部历史明细
// 已明标)。美元参考利率域,与 Treasury 财政汇率、
// BLS 劳工、Frankfurter 币种、CoinGecko 加密价不同域。
// 样本只收 type/effectiveDate/percentRate/
// volumeInBillions(SOFRAI 无 percentRate/volume 诚实
// null 不垫数),不收 percentile/target/average/index/
// revision 明细;许可未核、商用不假设,送判/八维/真读
// 恒 pending,不绕、不取钥匙。
// 候选留痕:US Census ACS API 现须 key(302 missing_key)
// 未选不取钥匙。
export interface NyfedRefRateEntry {
  type: string; effectiveDate: string;
  percentRate: number | null; volumeInBillions: number | null;
}
export interface NyfedRefRatesCatalogDraft {
  source: 'nyfed-ref-rates'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: NyfedRefRateEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NYFED_REF_RATES_ENDPOINT = 'https://markets.newyorkfed.org/api/rates/all/latest.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nyfed-ref-rates ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nyfed-ref-rates ${w} invalid`);
  return v;
}
function numOrNull(v: unknown, w: string): number | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`nyfed-ref-rates ${w} invalid`);
  return v;
}
export function parseNyfedRefRates(jsonText: string, limit = 3): { total: number; entries: NyfedRefRateEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nyfed-ref-rates json invalid'); }
  const rates = rec(root, 'root').refRates;
  if (!Array.isArray(rates) || rates.length === 0) throw new Error('nyfed-ref-rates refRates missing');
  const entries: NyfedRefRateEntry[] = [];
  for (const raw of rates) {
    const e = rec(raw, 'entry');
    const type = str(e.type, 'type');
    const effectiveDate = str(e.effectiveDate, 'effectiveDate');
    if (!DATE_RE.test(effectiveDate)) throw new Error('nyfed-ref-rates effectiveDate invalid');
    if (entries.length < limit) entries.push({
      type,
      effectiveDate,
      percentRate: numOrNull(e.percentRate, 'percentRate'),
      volumeInBillions: numOrNull(e.volumeInBillions, 'volumeInBillions'),
    });
  }
  return { total: rates.length, entries };
}
export function verifyNyfedRefRatesCatalogDraft(d: NyfedRefRatesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nyfed-ref-rates') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NYFED_REF_RATES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 6) errors.push('totalResults');
  if (!d.totalResultsScope.includes('refRates array length')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const types = new Set(d.entries.map((e) => e.type));
  if (types.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.type) errors.push(`type:${e.type}`);
    if (!DATE_RE.test(e.effectiveDate)) errors.push(`effectiveDate:${e.type}`);
    if (e.percentRate !== null && (typeof e.percentRate !== 'number' || e.percentRate < 0)) errors.push(`percentRate:${e.type}`);
    if (e.volumeInBillions !== null && (typeof e.volumeInBillions !== 'number' || e.volumeInBillions < 0)) errors.push(`volume:${e.type}`);
    if ('percentPercentile1' in e || 'targetRateFrom' in e || 'average30day' in e || 'index' in e || 'revisionIndicator' in e) errors.push(`extra-detail:${e.type}`);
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
