// 意义引擎第一百九十门 Stack Exchange 站点目录
// 草案核(CMD254·liudi-real-s2m52-1225)
// 侦察真抓:Stack Exchange 官方 API(无 key),
// /2.3/sites?pagesize=3 JSON;接口未给站点
// 总数字段(has_more=true),totalResults=null
// 不垫数,本次实查返回 3 个站点,样本前三
// 非全部明细。问答社区站点目录域,与既有
// devto-articles/hn-algolia-search 等不同源,
// 已查实盘 184 件草案避重,避重复门
// 96/138/139/143/145/172。样本只收
// name/apiSiteParameter/siteType,不收
// site_url/audience/图标等明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface StackExchangeSiteEntry {
  name: string; apiSiteParameter: string; siteType: string;
}
export interface StackExchangeSitesCatalogDraft {
  source: 'stackexchange-sites'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: StackExchangeSiteEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const STACKEXCHANGE_SITES_ENDPOINT = 'https://api.stackexchange.com/2.3/sites?pagesize=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseStackExchangeSites(payload: unknown, limit = 3): { total: number | null; entries: StackExchangeSiteEntry[] } {
  const items = (payload as Record<string, unknown> | null)?.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error('stackexchange-sites entries empty');
  const entries: StackExchangeSiteEntry[] = [];
  for (const item of items) {
    const e = item as Record<string, unknown>;
    if (typeof e.name !== 'string' || !e.name || typeof e.api_site_parameter !== 'string' || !e.api_site_parameter || typeof e.site_type !== 'string' || !e.site_type) {
      throw new Error('stackexchange-sites field invalid');
    }
    if (entries.length < limit) entries.push({ name: e.name, apiSiteParameter: e.api_site_parameter, siteType: e.site_type });
  }
  if (entries.length === 0) throw new Error('stackexchange-sites entries empty');
  return { total: null, entries };
}
export function verifyStackExchangeSitesCatalogDraft(d: StackExchangeSitesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'stackexchange-sites') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== STACKEXCHANGE_SITES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('has_more')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.apiSiteParameter));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.apiSiteParameter || !e.siteType) errors.push(`field:${e.apiSiteParameter}`);
    if ('siteUrl' in e || 'audience' in e || 'site_url' in e) errors.push(`extra-detail:${e.apiSiteParameter}`);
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
