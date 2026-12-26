// 意义引擎第一百五十八门 GitLab 公开项目目录正式目录卡
// (CMD254·liudi-real-s3k17-1225)
// 草案证据（hundredfiftyeight-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。响应头未给 x-total，totalResults=null 诚实
// 不垫数（公开项目口径、非 GitLab 全部项目），样本前三条非全部明细；
// 样本只收 id/name/pathWithNamespace/visibility/createdAt/starCount/
// forksCount，不收 description/仓库地址/namespace 明细/头像；
// 许可 unchecked、商用不假设。
import {
  verifyGitlabCatalogDraft,
  type GitlabCatalogDraft,
} from './gitlab-projects-catalog-draft';
export type GitlabCatalogCard = Omit<GitlabCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [450, 526, 527];
export function validateGitlabCatalogCard(v: unknown): GitlabCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('gitlab-projects card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('gitlab-projects card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GitlabCatalogDraft;
  const r = verifyGitlabCatalogDraft(draft);
  if (!r.ok) throw new Error(`gitlab-projects card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('gitlab-projects totalResults must stay null (no x-total given)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('gitlab-projects entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'sshUrl', 'httpUrl', 'namespace', 'avatarUrl']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`gitlab-projects entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('gitlab-projects fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GitlabCatalogDraft };
