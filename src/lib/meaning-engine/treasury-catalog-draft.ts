// 意义引擎第七门 US Treasury Fiscal Data 目录草案核（CMD252·liudi-real-s6m-1225）
// 侦察真抓:美国财政部官方 api.fiscaldata.treasury.gov rates_of_exchange
// (无 key)最近 3 条汇率。ECB data-api 同轮试探 HTTP400(序列键维度不符)
// 已记入草案 scoutedRejected,不冒充可用。本文件只做真样本解析+草案卡
// 校验,不冒充送判/八维/真读;三者恒 pending。
export interface TreasuryRateEntry {
  id: string; country: string; currency: string;
  exchangeRate: string; recordDate: string; effectiveDate: string;
}
export interface TreasuryCatalogDraft {
  source: 'us-treasury-fiscaldata'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number; sampleCount: number;
  entries: TreasuryRateEntry[];
  scoutedRejected: { source: string; httpStatus: number; bytes: number; sha256: string; reason: string }[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225252'; status: 'draft-not-sent'; note: string;
}
export const TREASURY_ENDPOINT =
  'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/rates_of_exchange';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`treasury ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`treasury ${w} missing`);
  return v.trim();
}
export function parseTreasuryRates(jsonText: string, limit = 3): {
  totalResults: number; entries: TreasuryRateEntry[];
} {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('treasury json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('treasury data missing');
  const meta = rec(r.meta, 'meta');
  const totalResults = meta['total-count'];
  if (typeof totalResults !== 'number' || !Number.isInteger(totalResults) || totalResults < r.data.length) {
    throw new Error('treasury total-count invalid');
  }
  const seen = new Set<string>();
  const entries: TreasuryRateEntry[] = [];
  for (const raw of r.data.slice(0, limit)) {
    const x = rec(raw, 'data[]');
    const id = str(x.country_currency_desc, 'country_currency_desc');
    if (seen.has(id)) throw new Error(`treasury entry duplicate: ${id}`);
    seen.add(id);
    const exchangeRate = str(x.exchange_rate, 'exchange_rate');
    if (!/^\d+(\.\d+)?$/.test(exchangeRate) || Number(exchangeRate) <= 0) {
      throw new Error(`treasury exchange_rate invalid: ${exchangeRate}`);
    }
    const recordDate = str(x.record_date, 'record_date');
    const effectiveDate = str(x.effective_date, 'effective_date');
    if (!DATE_RE.test(recordDate) || !DATE_RE.test(effectiveDate)) throw new Error('treasury date invalid');
    entries.push({
      id, country: str(x.country, 'country'), currency: str(x.currency, 'currency'),
      exchangeRate, recordDate, effectiveDate,
    });
  }
  return { totalResults, entries };
}
export function verifyTreasuryCatalogDraft(d: TreasuryCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'us-treasury-fiscaldata') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== TREASURY_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  if (d.totalResults < d.sampleCount) errors.push('totalResults');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^\d+(\.\d+)?$/.test(e.exchangeRate)) errors.push(`rate:${e.id}`);
    if (!DATE_RE.test(e.recordDate) || !DATE_RE.test(e.effectiveDate)) errors.push(`date:${e.id}`);
  }
  for (const rj of d.scoutedRejected) {
    if (rj.httpStatus === 200) errors.push(`rejected-not-rejected:${rj.source}`);
    if (!SHA256_RE.test(rj.sha256)) errors.push(`rejected-sha:${rj.source}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
