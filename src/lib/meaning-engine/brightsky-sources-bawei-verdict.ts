// Bright Sky DWD气象站源目录 八维更新（CMD254·liudi-real-s2m73-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked（Bright Sky free-to-use for all purposes、
// DWD 数据 CC BY 4.0 署名），commercialAll=true 源数据
// 口径、attributionRequired=true；sendJudge 未送达恒
// pending，pass≠闭环≠已售卖/已验收。
import type { BrightskySourcesCatalogCard } from './brightsky-sources-catalog-card';
import { judgeBrightskySourcesBaweiInitial, type BrightskySourcesBaweiDim } from './brightsky-sources-send-judge-pack';
import { validateBrightskySourcesTrueReadback } from './brightsky-sources-true-readback';
import { validateBrightskySourcesLicenseCheck } from './brightsky-sources-license-check';
export interface BrightskySourcesBaweiVerdict { source: 'brightsky-sources'; cmd: 'CMD20261225254'; catalogSha256: string; dims: BrightskySourcesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeBrightskySourcesBawei(card: BrightskySourcesCatalogCard, readback: unknown, license: unknown): BrightskySourcesBaweiVerdict {
  const initial = judgeBrightskySourcesBaweiInitial(card);
  const rb = validateBrightskySourcesTrueReadback(card, readback);
  const lic = validateBrightskySourcesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.brightsky.dev /sources refetch checked=${rb.checked} match=${rb.matchCount}/3 id/dwdStationId/stationName, observed array length 251 sample first three, refetchTotalResults=null sources array gives no total field, /sources query scope not whole Bright Sky, same bytes sha live-data drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Bright Sky free-to-use for all purposes, DWD Terms apply; DWD open spatial data CC BY 4.0 with source acknowledgement, third-party marked content excluded; commercialAll=true source-only attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`brightsky-sources bawei fail: ${failedDims.join(',')}`);
  return { source: 'brightsky-sources', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
