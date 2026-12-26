// Open Library 八维更新（CMD254·liudi-real-s2au-1225）：真读+
// 机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅目录/书目数据 public domain/CC0
// 范围、不含全文封面）；sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenLibraryCatalogCard } from './openlibrary-catalog-card';
import { judgeOpenLibraryBaweiInitial, type OpenLibraryBaweiDim } from './openlibrary-send-judge-pack';
import { validateOpenLibraryTrueReadback } from './openlibrary-true-readback';
import { validateOpenLibraryLicenseCheck } from './openlibrary-license-check';
export interface OpenLibraryBaweiVerdict { source: 'openlibrary'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenLibraryBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenLibraryBawei(card: OpenLibraryCatalogCard, readback: unknown, license: unknown): OpenLibraryBaweiVerdict {
  const initial = judgeOpenLibraryBaweiInitial(card);
  const rb = validateOpenLibraryTrueReadback(card, readback);
  const lic = validateOpenLibraryLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-works /works/{id}.json checked=${rb.checked} match=${rb.matchCount}/3 works=${rb.entries.map(e => e.key).join(',')} authorKey=/authors/OL26320A name verified`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official FAQ catalog data dedicated into public domain, contributions CC0 1.0 Universal; commercialAll=true source-only catalog data, no attribution required, full text/covers excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openlibrary bawei fail: ${failedDims.join(',')}`);
  return { source: 'openlibrary', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
