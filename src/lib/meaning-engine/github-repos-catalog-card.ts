// 意义引擎第三十二门 GitHub 公开仓库正式目录卡（CMD254·liudi-real-s3an-1225）
// 草案证据（thirtysecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=92 为
// language:typescript stars:>50000 查询口径，非全部 GitHub 仓库；
// 样本 licenseSpdx 仅源内字段，许可未核，商用不假设。
import {
  verifyGithubReposCatalogDraft,
  type GithubReposCatalogDraft,
} from './github-repos-catalog-draft';
export type GithubReposCatalogCard = Omit<GithubReposCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateGithubReposCatalogCard(v: unknown): GithubReposCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('github-repos card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('github-repos card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GithubReposCatalogDraft;
  const r = verifyGithubReposCatalogDraft(draft);
  if (!r.ok) throw new Error(`github-repos card invalid: ${r.errors.join(',')}`);
  if (!draft.query.includes('language:typescript') || !draft.query.includes('stars:>50000')) {
    throw new Error('github-repos query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.fullName || !e.licenseSpdx) throw new Error('github-repos entry identity incomplete');
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('github-repos totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('github-repos fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GithubReposCatalogDraft };
