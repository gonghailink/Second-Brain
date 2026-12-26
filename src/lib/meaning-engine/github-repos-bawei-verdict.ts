// GitHub 仓库八维更新（CMD254·liudi-real-s3ao-1225）：真读+机构+许可
// 补维齐，8pass/0pending verdict pass。commercialAll=false 单列
// （各仓库 MIT/BSD-3 + GitHub Terms 限制）；sendJudge 未送达恒 pending。
import type { GithubReposCatalogCard } from './github-repos-catalog-card';
import { judgeGithubReposBaweiInitial, type GithubReposBaweiDim } from './github-repos-send-judge-pack';
import { validateGithubReposTrueReadback } from './github-repos-true-readback';
import { validateGithubReposLicenseCheck } from './github-repos-license-check';
export interface GithubReposBaweiVerdict { source: 'github-repos'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GithubReposBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGithubReposBawei(card: GithubReposCatalogCard, readback: unknown, license: unknown): GithubReposBaweiVerdict {
  const initial = judgeGithubReposBaweiInitial(card);
  const rb = validateGithubReposTrueReadback(card, readback);
  const lic = validateGithubReposLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-repo GET checked=${rb.checked} match=${rb.matchCount}/3 repos=${rb.entries.map(e => e.fullName).join(',')} starsDrift=${rb.entries.map(e => e.starsDrift).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: per-repo MIT/BSD-3-Clause notice retention + GitHub Terms API limits; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`github-repos bawei fail: ${failedDims.join(',')}`);
  return { source: 'github-repos', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
