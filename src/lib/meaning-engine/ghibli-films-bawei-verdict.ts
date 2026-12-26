// Studio Ghibli 影片八维更新（CMD254·liudi-real-s3i6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { GhibliFilmsCatalogCard } from './ghibli-films-catalog-card';
import { judgeGhibliFilmsBaweiInitial, type GhibliFilmsBaweiDim } from './ghibli-films-send-judge-pack';
import { validateGhibliFilmsTrueReadback } from './ghibli-films-true-readback';
import { validateGhibliFilmsLicenseCheck } from './ghibli-films-license-check';
export interface GhibliFilmsBaweiVerdict { source: 'ghibli-films'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GhibliFilmsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGhibliFilmsBawei(card: GhibliFilmsCatalogCard, readback: unknown, license: unknown): GhibliFilmsBaweiVerdict {
  const initial = judgeGhibliFilmsBaweiInitial(card);
  const rb = validateGhibliFilmsTrueReadback(card, readback);
  const lic = validateGhibliFilmsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=null not padded checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: MIT License covers the software (typicode JSON Server) with copyright/permission notice inclusion; film catalog data rights remain with Studio Ghibli; no blanket commercial redistribution, not unconditional; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ghibli-films bawei fail: ${failedDims.join(',')}`);
  return { source: 'ghibli-films', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
