// 意义引擎第一百九十门 Stack Exchange 站点目录正式目录卡
// (CMD254·liudi-real-s2m53-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给站点总数字段(has_more=true)，
// totalResults=null 不垫数，本次实查返回 3 个
// 站点、样本前三非全部明细；样本只收
// name/apiSiteParameter/siteType，不收
// site_url/audience/图标明细；许可 unchecked、
// 商用不假设。
import {
  verifyStackExchangeSitesCatalogDraft,
  type StackExchangeSitesCatalogDraft,
} from './stackexchange-sites-catalog-draft';
export type StackExchangeSitesCatalogCard = Omit<StackExchangeSitesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['stackoverflow', 'serverfault', 'superuser'];
export function validateStackExchangeSitesCatalogCard(v: unknown): StackExchangeSitesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('stackexchange-sites card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('stackexchange-sites card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as StackExchangeSitesCatalogDraft;
  const r = verifyStackExchangeSitesCatalogDraft(draft);
  if (!r.ok) throw new Error(`stackexchange-sites card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('stackexchange-sites totalResults must stay null (no site-total field, has_more=true)');
  }
  const keys = draft.entries.map((e) => e.apiSiteParameter);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('stackexchange-sites entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['siteUrl', 'site_url', 'audience']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`stackexchange-sites entry must not carry ${banned}`);
      }
    }
    if (!e.name || !e.siteType) {
      throw new Error('stackexchange-sites entry field empty');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('stackexchange-sites fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { StackExchangeSitesCatalogDraft };
