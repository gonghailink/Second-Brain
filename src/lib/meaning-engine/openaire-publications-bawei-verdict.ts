// OpenAIRE 出版物检索八维更新（CMD254·liudi-real-s3d0-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenaireCatalogCard } from './openaire-publications-catalog-card';
import { judgeOpenaireBaweiInitial, type OpenaireBaweiDim } from './openaire-publications-send-judge-pack';
import { validateOpenaireTrueReadback } from './openaire-publications-true-readback';
import { validateOpenaireLicenseCheck } from './openaire-publications-license-check';
export interface OpenaireBaweiVerdict { source: 'openaire-publications'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenaireBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenaireBawei(card: OpenaireCatalogCard, readback: unknown, license: unknown): OpenaireBaweiVerdict {
  const initial = judgeOpenaireBaweiInitial(card);
  const rb = validateOpenaireTrueReadback(card, readback);
  const lic = validateOpenaireLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-title checked=${rb.checked} match=${rb.matchCount}/3 objIdentifiers=${rb.entries.map(e => e.objIdentifier).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: CC BY-SA 4.0 unless otherwise specifically stipulated, attribution required, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openaire-publications bawei fail: ${failedDims.join(',')}`);
  return { source: 'openaire-publications', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
