// AWC METAR 八维更新（CMD254·liudi-real-s6bd-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅本源 NWS/AWC 信息 public domain
// 范围）；sendJudge 未送达恒 pending，pass≠闭环。
import type { AwcMetarCatalogCard } from './awc-metar-catalog-card';
import { judgeAwcMetarBaweiInitial, type AwcMetarBaweiDim } from './awc-metar-send-judge-pack';
import { validateAwcMetarTrueReadback } from './awc-metar-true-readback';
import { validateAwcMetarLicenseCheck } from './awc-metar-license-check';
export interface AwcMetarBaweiVerdict { source: 'awc-metar'; cmd: 'CMD20261225254'; catalogSha256: string; dims: AwcMetarBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeAwcMetarBawei(card: AwcMetarCatalogCard, readback: unknown, license: unknown): AwcMetarBaweiVerdict {
  const initial = judgeAwcMetarBaweiInitial(card);
  const rb = validateAwcMetarTrueReadback(card, readback);
  const lic = validateAwcMetarLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-station checked=${rb.checked} match=${rb.matchCount}/3 stations=${rb.entries.map(e => e.icaoId).join(',')} combined refetch byte-identical`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: NWS information public domain any lawful purpose per weather.gov disclaimer; commercialAll=true source-only, no attribution required, no own-claim/endorsement/official-material conditions', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`awc-metar bawei fail: ${failedDims.join(',')}`);
  return { source: 'awc-metar', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
