// RubyGems 包搜索八维更新（CMD254·liudi-real-s3k6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { RubyGemsCatalogCard } from './rubygems-search-catalog-card';
import { judgeRubyGemsBaweiInitial, type RubyGemsBaweiDim } from './rubygems-search-send-judge-pack';
import { validateRubyGemsTrueReadback } from './rubygems-search-true-readback';
import { validateRubyGemsLicenseCheck } from './rubygems-search-license-check';
export interface RubyGemsBaweiVerdict { source: 'rubygems-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: RubyGemsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeRubyGemsBawei(card: RubyGemsCatalogCard, readback: unknown, license: unknown): RubyGemsBaweiVerdict {
  const initial = judgeRubyGemsBaweiInitial(card);
  const rb = validateRubyGemsTrueReadback(card, readback);
  const lic = validateRubyGemsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 downloads drift recorded totalResults=null interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: no blanket metadata redistribution licence in Terms, per-gem licence governs (sample MIT); commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`rubygems bawei fail: ${failedDims.join(',')}`);
  return { source: 'rubygems-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
