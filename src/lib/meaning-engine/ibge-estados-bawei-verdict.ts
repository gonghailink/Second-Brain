// IBGE 八维更新（CMD254·liudi-real-s2c0-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { IbgeEstadosCatalogCard } from './ibge-estados-catalog-card';
import { judgeIbgeEstadosBaweiInitial, type IbgeEstadosBaweiDim } from './ibge-estados-send-judge-pack';
import { validateIbgeEstadosTrueReadback } from './ibge-estados-true-readback';
import { validateIbgeEstadosLicenseCheck } from './ibge-estados-license-check';
export interface IbgeEstadosBaweiVerdict { source: 'ibge-estados'; cmd: 'CMD20261225254'; catalogSha256: string; dims: IbgeEstadosBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeIbgeEstadosBawei(card: IbgeEstadosCatalogCard, readback: unknown, license: unknown): IbgeEstadosBaweiVerdict {
  const initial = judgeIbgeEstadosBaweiInitial(card);
  const rb = validateIbgeEstadosTrueReadback(card, readback);
  const lic = validateIbgeEstadosLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official estados refetch sha equal + per-id refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=${rb.refetchTotalResults} siglas=${rb.entries.map(e => e.sigla).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official pages fetched carry no public-domain or blanket commercial redistribution statement, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ibge-estados bawei fail: ${failedDims.join(',')}`);
  return { source: 'ibge-estados', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
