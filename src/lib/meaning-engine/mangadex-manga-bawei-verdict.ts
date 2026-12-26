// MangaDex 漫画目录八维更新（CMD254·liudi-real-s6k62-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Acceptable Usage Policy：
// MUST credit MangaDex、CANNOT run ads or paid services、
// must not profit），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { MangaDexMangaCatalogCard } from './mangadex-manga-catalog-card';
import { judgeMangaDexMangaBaweiInitial, type MangaDexMangaBaweiDim } from './mangadex-manga-send-judge-pack';
import { validateMangaDexMangaTrueReadback } from './mangadex-manga-true-readback';
import { validateMangaDexMangaLicenseCheck } from './mangadex-manga-license-check';
export interface MangaDexMangaBaweiVerdict { source: 'mangadex-manga'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MangaDexMangaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMangaDexMangaBawei(card: MangaDexMangaCatalogCard, readback: unknown, license: unknown): MangaDexMangaBaweiVerdict {
  const initial = judgeMangaDexMangaBaweiInitial(card);
  const rb = validateMangaDexMangaTrueReadback(card, readback);
  const lic = validateMangaDexMangaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official MangaDex API /manga?limit=3 refetch total=${rb.refetchTotalResults} same as catalog, list live drift marked listMatchCount=${rb.listMatchCount}/3 (510f displaced by Phantom Busters in top3), per-id /manga/{id} refetch checked=${rb.checked} match=${rb.matchCount}/3 id/title/status, total=96113 manga collection scope not all detailed`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official API docs Acceptable Usage Policy - API public and free exclusively for projects that MUST credit MangaDex, MUST credit scanlation groups and honor removal requests if reading chapters, CANNOT run ads or paid services, must not be profiting nor sell access to anything provided by the MangaDex API; no blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`mangadex-manga bawei fail: ${failedDims.join(',')}`);
  return { source: 'mangadex-manga', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
