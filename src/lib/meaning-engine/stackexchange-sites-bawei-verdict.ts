// Stack Exchange 站点目录 八维更新（CMD254·liudi-real-s2m54-1225）：
// 机构+许可补维 pass，真读因官方 API throttle_violation
// 限流未绕行恒 pending，7pass/1pending verdict pending。
// 许可 checked-restricted（CC BY-SA 署名+相同方式共享、
// 条款限个人非商用、无 blanket 商用再分发），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pending≠闭环≠商用放行。
import type { StackExchangeSitesCatalogCard } from './stackexchange-sites-catalog-card';
import { judgeStackExchangeSitesBaweiInitial, type StackExchangeSitesBaweiDim } from './stackexchange-sites-send-judge-pack';
import { validateStackExchangeSitesTrueReadback } from './stackexchange-sites-true-readback';
import { validateStackExchangeSitesLicenseCheck } from './stackexchange-sites-license-check';
export interface StackExchangeSitesBaweiVerdict { source: 'stackexchange-sites'; cmd: 'CMD20261225254'; catalogSha256: string; dims: StackExchangeSitesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'pending-throttled'; accepted: false; price: null; }
export function judgeStackExchangeSitesBawei(card: StackExchangeSitesCatalogCard, readback: unknown, license: unknown): StackExchangeSitesBaweiVerdict {
  const initial = judgeStackExchangeSitesBaweiInitial(card);
  const rb = validateStackExchangeSitesTrueReadback(card, readback);
  const lic = validateStackExchangeSitesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pending' as const, evidence: `official api.stackexchange.com /2.3/sites?pagesize=3 refetch HTTP400 throttle_violation checked=${rb.checked} match=${rb.matchCount}/3, IP throttled 27472 seconds not bypassed, refetchTotalResults=null has_more=true not whole Stack Exchange network`, missing: 'throttle window expiry then refetch name/apiSiteParameter/siteType match 3/3' };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: user contributions CC BY-SA with attribution, Public Network Terms personal noncommercial limit outside API, site-directory metadata no blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`stackexchange-sites bawei fail: ${failedDims.join(',')}`);
  return { source: 'stackexchange-sites', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'pending-throttled', accepted: false, price: null };
}
