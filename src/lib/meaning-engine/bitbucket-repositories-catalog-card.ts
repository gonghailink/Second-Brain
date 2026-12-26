// 意义引擎第一百六十七门 Bitbucket 公开仓库目录
// 正式目录卡(CMD254·liudi-real-s2m25-1225)
// 草案证据原样升级 status，三 pending 不变。接口明示 size=406，
// 明标 atlassian 工作区公开仓库口径、非 Bitbucket 全集，样本
// 前三非全部明细；样本只收 fullName/slug/language，不收
// description/links/owner/website；许可 unchecked、商用不假设。
import {
  verifyBitbucketRepositoriesCatalogDraft,
  type BitbucketRepositoriesCatalogDraft,
} from './bitbucket-repositories-catalog-draft';
export type BitbucketRepositoriesCatalogCard = Omit<BitbucketRepositoriesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_FULL_NAMES = [
  'atlassian/atlassian-event', 'atlassian/atlassian-plugins', 'atlassian/atlassian-refapp',
];
export function validateBitbucketRepositoriesCatalogCard(v: unknown): BitbucketRepositoriesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('bitbucket-repositories card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('bitbucket-repositories card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as BitbucketRepositoriesCatalogDraft;
  const r = verifyBitbucketRepositoriesCatalogDraft(draft);
  if (!r.ok) throw new Error(`bitbucket-repositories card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 406) {
    throw new Error('bitbucket-repositories totalResults must stay 406 (atlassian workspace scope)');
  }
  const fullNames = draft.entries.map((e) => e.fullName);
  if (JSON.stringify(fullNames) !== JSON.stringify(EXPECTED_FULL_NAMES)) {
    throw new Error('bitbucket-repositories entry fullNames incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'links', 'owner', 'website']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`bitbucket-repositories entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('bitbucket-repositories fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { BitbucketRepositoriesCatalogDraft };
