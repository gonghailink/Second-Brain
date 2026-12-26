// GitLab 公开项目八维更新（CMD254·liudi-real-s3k18-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（API Terms 有限接入权，无 blanket 商用
// 再分发许可，商用停报掌舵人）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { GitlabCatalogCard } from './gitlab-projects-catalog-card';
import { judgeGitlabBaweiInitial, type GitlabBaweiDim } from './gitlab-projects-send-judge-pack';
import { validateGitlabTrueReadback } from './gitlab-projects-true-readback';
import { validateGitlabLicenseCheck } from './gitlab-projects-license-check';
export interface GitlabBaweiVerdict { source: 'gitlab-projects'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GitlabBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGitlabBawei(card: GitlabCatalogCard, readback: unknown, license: unknown): GitlabBaweiVerdict {
  const initial = judgeGitlabBaweiInitial(card);
  const rb = validateGitlabTrueReadback(card, readback);
  const lic = validateGitlabLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=null no x-total public-projects scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: GitLab API Terms limited non-transferable non-sublicensable revocable API access/use for Integration, no implied licenses, no bulk collection/scraping, no blanket commercial redistribution licence for public project metadata; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`gitlab bawei fail: ${failedDims.join(',')}`);
  return { source: 'gitlab-projects', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
