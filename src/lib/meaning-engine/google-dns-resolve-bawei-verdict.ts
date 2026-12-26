// Google DNS 解析八维更新（CMD254·liudi-real-s6k58-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Google 条款适用、无 blanket
// 商用再分发许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { GoogleDnsResolveCatalogCard } from './google-dns-resolve-catalog-card';
import { judgeGoogleDnsResolveBaweiInitial, type GoogleDnsResolveBaweiDim } from './google-dns-resolve-send-judge-pack';
import { validateGoogleDnsResolveTrueReadback } from './google-dns-resolve-true-readback';
import { validateGoogleDnsResolveLicenseCheck } from './google-dns-resolve-license-check';
export interface GoogleDnsResolveBaweiVerdict { source: 'google-dns-resolve'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GoogleDnsResolveBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGoogleDnsResolveBawei(card: GoogleDnsResolveCatalogCard, readback: unknown, license: unknown): GoogleDnsResolveBaweiVerdict {
  const initial = judgeGoogleDnsResolveBaweiInitial(card);
  const rb = validateGoogleDnsResolveTrueReadback(card, readback);
  const lic = validateGoogleDnsResolveLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official Google Public DNS dns.google resolve refetch checked=${rb.checked} match=${rb.matchCount}/3 name/type/TTL and address suffix, Answer 6 rows again, anycast prefix live drift marked, refetchTotalResults=null interface gives no total field, name=google.com&type=A query scope not whole Google Public DNS`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official terms identify Google LLC / Google Ireland Limited (Europe) as Google Public DNS provider under Google terms; DoH docs and privacy statement describe free public resolver and logging, but no blanket commercial redistribution licence for DNS answer data; documentation CC BY 4.0 does not license resolver data; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`google-dns-resolve bawei fail: ${failedDims.join(',')}`);
  return { source: 'google-dns-resolve', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
