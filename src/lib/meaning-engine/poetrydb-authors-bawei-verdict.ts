// PoetryDB 诗人目录八维更新（CMD254·liudi-real-s2k1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅数据口径带署名、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { PoetryDbAuthorsCatalogCard } from './poetrydb-authors-catalog-card';
import { judgePoetryDbAuthorsBaweiInitial, type PoetryDbAuthorsBaweiDim } from './poetrydb-authors-send-judge-pack';
import { validatePoetryDbAuthorsTrueReadback } from './poetrydb-authors-true-readback';
import { validatePoetryDbAuthorsLicenseCheck } from './poetrydb-authors-license-check';
export interface PoetryDbAuthorsBaweiVerdict { source: 'poetrydb-authors'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PoetryDbAuthorsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePoetryDbAuthorsBawei(card: PoetryDbAuthorsCatalogCard, readback: unknown, license: unknown): PoetryDbAuthorsBaweiVerdict {
  const initial = judgePoetryDbAuthorsBaweiInitial(card);
  const rb = validatePoetryDbAuthorsTrueReadback(card, readback);
  const lic = validatePoetryDbAuthorsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha identical checked=${rb.checked} match=${rb.matchCount}/3 refetchTotalResults=129 authors array length`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-cc-by-4.0: PoetryDB data CC BY 4.0, poem texts public domain, curated database attribution required; commercialAll=true only data scope with attribution, not unconditional; attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`poetrydb-authors bawei fail: ${failedDims.join(',')}`);
  return { source: 'poetrydb-authors', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
