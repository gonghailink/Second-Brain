// 意义引擎第一百八十八门 Google DNS 解析 正式目录卡
// (CMD254·liudi-real-s6k57-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查 Answer 6 条(name=google.com&type=A 口径、
// 非 Google Public DNS 全集)、样本前三非全部明细；
// 样本只收 name/type/TTL/data，不收 Comment/Question
// 明细；许可 unchecked、商用不假设。
import {
  verifyGoogleDnsResolveCatalogDraft,
  type GoogleDnsResolveCatalogDraft,
} from './google-dns-resolve-catalog-draft';
export type GoogleDnsResolveCatalogCard = Omit<GoogleDnsResolveCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['142.251.116.102', '142.251.116.139', '142.251.116.113'];
export function validateGoogleDnsResolveCatalogCard(v: unknown): GoogleDnsResolveCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('google-dns-resolve card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('google-dns-resolve card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GoogleDnsResolveCatalogDraft;
  const r = verifyGoogleDnsResolveCatalogDraft(draft);
  if (!r.ok) throw new Error(`google-dns-resolve card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('google-dns-resolve totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.data);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('google-dns-resolve entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['Comment', 'Question']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`google-dns-resolve entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('google-dns-resolve fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GoogleDnsResolveCatalogDraft };
