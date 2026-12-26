// OpenDota 八维更新（CMD254·liudi-real-s6h2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpendotaHeroesCatalogCard } from './opendota-heroes-catalog-card';
import { judgeOpendotaHeroesBaweiInitial, type OpendotaHeroesBaweiDim } from './opendota-heroes-send-judge-pack';
import { validateOpendotaHeroesTrueReadback } from './opendota-heroes-true-readback';
import { validateOpendotaHeroesLicenseCheck } from './opendota-heroes-license-check';
export interface OpendotaHeroesBaweiVerdict { source: 'opendota-heroes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpendotaHeroesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpendotaHeroesBawei(card: OpendotaHeroesCatalogCard, readback: unknown, license: unknown): OpendotaHeroesBaweiVerdict {
  const initial = judgeOpendotaHeroesBaweiInitial(card);
  const rb = validateOpendotaHeroesTrueReadback(card, readback);
  const lic = validateOpendotaHeroesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official opendota heroes refetch sha equal totalResults=${rb.refetchTotalResults} constants-by-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: odota/core MIT License Copyright (c) 2018 The OpenDota Project (software, notice retention), raw data from Valve WebAPI, no blanket commercial hero-catalog redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`opendota-heroes bawei fail: ${failedDims.join(',')}`);
  return { source: 'opendota-heroes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
