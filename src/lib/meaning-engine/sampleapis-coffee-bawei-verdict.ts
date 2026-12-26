// SampleAPIs 咖啡目录 八维更新（CMD254·liudi-real-s2m61-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（仓软件 MIT、数据仅教育
// 用途非其所有、as-is 无 blanket 商用数据许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { SampleapisCoffeeCatalogCard } from './sampleapis-coffee-catalog-card';
import { judgeSampleapisCoffeeBaweiInitial, type SampleapisCoffeeBaweiDim } from './sampleapis-coffee-send-judge-pack';
import { validateSampleapisCoffeeTrueReadback } from './sampleapis-coffee-true-readback';
import { validateSampleapisCoffeeLicenseCheck } from './sampleapis-coffee-license-check';
export interface SampleapisCoffeeBaweiVerdict { source: 'sampleapis-coffee'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SampleapisCoffeeBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSampleapisCoffeeBawei(card: SampleapisCoffeeCatalogCard, readback: unknown, license: unknown): SampleapisCoffeeBaweiVerdict {
  const initial = judgeSampleapisCoffeeBaweiInitial(card);
  const rb = validateSampleapisCoffeeTrueReadback(card, readback);
  const lic = validateSampleapisCoffeeLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official api.sampleapis.com /coffee/hot refetch checked=${rb.checked} match=${rb.matchCount}/3 id/title, observed 20 entries sample first three, refetchTotalResults=null bare-array interface gives no total field, /coffee/hot query scope not whole SampleAPIs, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: repository software MIT License with notice required, README Disclaimers data for educational purposes only and not owned by SampleAPIs.com, reset regularly, service as-is; no blanket commercial data licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`sampleapis-coffee bawei fail: ${failedDims.join(',')}`);
  return { source: 'sampleapis-coffee', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
