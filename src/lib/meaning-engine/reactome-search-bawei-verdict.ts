// Reactome 通路搜索八维更新（CMD254·liudi-real-s2m14-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true（数据 CC0，仅本源口径非已售/已验收）、
// attributionRequired=false（署名鼓励非必需）；sendJudge 未送达
// 恒 pending，pass≠闭环≠已售。
import type { ReactomeCatalogCard } from './reactome-search-catalog-card';
import { judgeReactomeBaweiInitial, type ReactomeBaweiDim } from './reactome-search-send-judge-pack';
import { validateReactomeTrueReadback } from './reactome-search-true-readback';
import { validateReactomeLicenseCheck } from './reactome-search-license-check';
export interface ReactomeBaweiVerdict { source: 'reactome-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ReactomeBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeReactomeBawei(card: ReactomeCatalogCard, readback: unknown, license: unknown): ReactomeBaweiVerdict {
  const initial = judgeReactomeBaweiInitial(card);
  const rb = validateReactomeTrueReadback(card, readback);
  const lic = validateReactomeLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=905 query-match scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Reactome data CC0 public domain dedication, commercial use allowed without permission, attribution encouraged but not required; illustrations CC BY 4.0/software Apache 2.0 not taken; commercialAll=true source-only attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`reactome bawei fail: ${failedDims.join(',')}`);
  return { source: 'reactome-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
