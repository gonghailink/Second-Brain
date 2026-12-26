// 意义引擎第七十九门 Docker Hub 仓库搜索正式目录卡（CMD254·liudi-real-s6d6-1225）
// 草案证据（seventyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1147 为
// count query=climate 查询口径，样本为第一页三条，非全部仓库明细；
// 样本只收 repoName/starCount/pullCount/isAutomated/isOfficial，
// 不收 short_description/repo_owner；许可未核，商用不假设。
import {
  verifyDockerHubRepositoriesCatalogDraft,
  type DockerHubRepositoriesCatalogDraft,
} from './docker-hub-repositories-catalog-draft';
export type DockerHubRepositoriesCatalogCard = Omit<DockerHubRepositoriesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DOCKER_HUB_REPOSITORIES_TOTAL = 1147;
const REPO_RE = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/;
export function validateDockerHubRepositoriesCatalogCard(v: unknown): DockerHubRepositoriesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('docker-hub-repositories card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('docker-hub-repositories card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DockerHubRepositoriesCatalogDraft;
  const r = verifyDockerHubRepositoriesCatalogDraft(draft);
  if (!r.ok) throw new Error(`docker-hub-repositories card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'query=climate&page_size=3') {
    throw new Error('docker-hub-repositories query scope mismatch');
  }
  if (draft.totalResults !== DOCKER_HUB_REPOSITORIES_TOTAL) {
    throw new Error('docker-hub-repositories totalResults must be 1147');
  }
  for (const e of draft.entries) {
    if (!REPO_RE.test(e.repoName)
      || !Number.isInteger(e.starCount) || e.starCount < 0
      || !Number.isInteger(e.pullCount) || e.pullCount < 0
      || typeof e.isAutomated !== 'boolean' || typeof e.isOfficial !== 'boolean') {
      throw new Error('docker-hub-repositories entry identity incomplete');
    }
    if ('shortDescription' in e || 'short_description' in e || 'repoOwner' in e || 'repo_owner' in e) {
      throw new Error('docker-hub-repositories entry must not carry short_description/repo_owner');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('docker-hub-repositories fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DockerHubRepositoriesCatalogDraft };
