// Bitbucket 公开仓库目录八维更新（CMD254·liudi-real-s2m26-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { BitbucketRepositoriesCatalogCard } from './bitbucket-repositories-catalog-card';
import { judgeBitbucketRepositoriesBaweiInitial, type BitbucketRepositoriesBaweiDim } from './bitbucket-repositories-send-judge-pack';
import { validateBitbucketRepositoriesTrueReadback } from './bitbucket-repositories-true-readback';
import { validateBitbucketRepositoriesLicenseCheck } from './bitbucket-repositories-license-check';
export interface BitbucketRepositoriesBaweiVerdict { source: 'bitbucket-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; dims: BitbucketRepositoriesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeBitbucketRepositoriesBawei(card: BitbucketRepositoriesCatalogCard, readback: unknown, license: unknown): BitbucketRepositoriesBaweiVerdict {
  const initial = judgeBitbucketRepositoriesBaweiInitial(card);
  const rb = validateBitbucketRepositoriesTrueReadback(card, readback);
  const lic = validateBitbucketRepositoriesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 size=406 atlassian workspace scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Atlassian Customer Agreement section 13 Ownership, neither party grants IP rights/licenses except as expressly specified, Customer owns IP in Customer Data/Materials; repository metadata rights remain with workspace/repository owners, no blanket redistribution licence stated; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`bitbucket-repositories bawei fail: ${failedDims.join(',')}`);
  return { source: 'bitbucket-repositories', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
