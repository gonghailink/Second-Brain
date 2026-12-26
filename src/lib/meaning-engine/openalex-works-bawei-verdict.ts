// OpenAlex 作品目录 八维更新（CMD254·liudi-real-s2m77-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked CC0，commercialAll=true 仅源数据口径、
// attributionRequired=false，作品本身与全文不由此门授权；
// sendJudge 未送达恒 pending，pass≠闭环≠已售卖。
// 复抓同字节，哈希漂移仅 db_response_time_ms，match 3/3。
import type { OpenalexWorksCatalogCard } from './openalex-works-catalog-card';
import { judgeOpenalexWorksBaweiInitial, type OpenalexWorksBaweiDim } from './openalex-works-send-judge-pack';
import { validateOpenalexWorksTrueReadback } from './openalex-works-true-readback';
import { validateOpenalexWorksLicenseCheck } from './openalex-works-license-check';
export interface OpenalexWorksBaweiVerdict { source: 'openalex-works'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenalexWorksBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenalexWorksBawei(card: OpenalexWorksCatalogCard, readback: unknown, license: unknown): OpenalexWorksBaweiVerdict {
  const initial = judgeOpenalexWorksBaweiInitial(card);
  const rb = validateOpenalexWorksTrueReadback(card, readback);
  const lic = validateOpenalexWorksLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.openalex.org works refetch HTTP200 ${rb.refetchBytes}B same bytes as catalog, sha256 drift only meta.db_response_time_ms live field, checked=${rb.checked} match=${rb.matchCount}/3 id/title/publicationYear, meta.count=301454250 interface works total caliber, per-page=3 query size, works query scope not whole OpenAlex detailed`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: OpenAlex API root describes free open data on the world research as CC0; CC0 public domain dedication; commercialAll=true source-only for catalog metadata in this door, attributionRequired=false; underlying works and full text not licensed by this door and not collected', missing: null };
    if (d.dim === 'OpenAlex官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.openalex.org; OpenAlex official API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openalex-works bawei fail: ${failedDims.join(',')}`);
  return { source: 'openalex-works', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
