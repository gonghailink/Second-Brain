// 意义引擎第一百八十七门 UN Comtrade 贸易预览
// 草案核(CMD254·liudi-real-s2m48-1225)
// 侦察真抓:UN Comtrade 官方预览 API(无 key),
// public/v1/preview/C/A/HS JSON;接口 count=3
// 为本次查询口径 totalResults=3 明标,非
// Comtrade 全集,样本三条即本次返回全部。
// 国际贸易域,与既有 imf-indicators/
// worldbank-countries/ecb-icp-hicp 等不同源,
// 已查实盘 181 件草案避重,避重复门
// 96/138/139/143/145/172。候选 Census ACS
// 缺 key 页、Solar System 401、xeno-canto
// 404、MyMemory 429、CourtListener 401,
// 均未绕;StackExchange/Google DNS/agify
// 200 留候选未取。样本只收 reporterCode/
// period/flowCode/partnerCode/cmdCode,不收
// primaryValue/fobvalue/qty/netWgt 明细;
// 许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface UnComtradePreviewEntry {
  reporterCode: number; period: string; flowCode: string;
  partnerCode: number; cmdCode: string;
}
export interface UnComtradePreviewCatalogDraft {
  source: 'un-comtrade-preview'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: UnComtradePreviewEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UN_COMTRADE_PREVIEW_ENDPOINT = 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=TOTAL&period=2022&flowCode=X&partnerCode=0&reporterCode=156,842,276';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseUnComtradePreview(payload: unknown, limit = 3): { total: number | null; entries: UnComtradePreviewEntry[] } {
  const p = payload as Record<string, unknown> | null;
  const data = p?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('un-comtrade-preview entries empty');
  const entries: UnComtradePreviewEntry[] = [];
  for (const item of data) {
    const e = item as Record<string, unknown>;
    if (typeof e.reporterCode !== 'number' || typeof e.period !== 'string' || !e.period
      || typeof e.flowCode !== 'string' || !e.flowCode
      || typeof e.partnerCode !== 'number'
      || typeof e.cmdCode !== 'string' || !e.cmdCode) {
      throw new Error('un-comtrade-preview field invalid');
    }
    if (entries.length < limit) {
      entries.push({
        reporterCode: e.reporterCode, period: e.period, flowCode: e.flowCode,
        partnerCode: e.partnerCode, cmdCode: e.cmdCode,
      });
    }
  }
  if (entries.length === 0) throw new Error('un-comtrade-preview entries empty');
  return { total: typeof p?.count === 'number' ? p.count : null, entries };
}
export function verifyUnComtradePreviewCatalogDraft(d: UnComtradePreviewCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'un-comtrade-preview') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UN_COMTRADE_PREVIEW_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 3) errors.push('totalResults');
  if (!d.totalResultsScope.includes('156')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.reporterCode}|${e.period}|${e.flowCode}|${e.partnerCode}|${e.cmdCode}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (typeof e.reporterCode !== 'number' || !e.period || !e.flowCode
      || typeof e.partnerCode !== 'number' || !e.cmdCode) errors.push(`field:${e.reporterCode}`);
    if ('primaryValue' in e || 'fobvalue' in e || 'qty' in e || 'netWgt' in e) errors.push(`extra-detail:${e.reporterCode}`);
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
