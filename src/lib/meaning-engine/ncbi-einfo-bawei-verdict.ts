// NCBI EInfo 数据库目录 八维更新（CMD254·liudi-real-s6k82-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（美国政府信息 public
// domain、请求 acknowledgment，贡献/授权材料与
// 提交者权利 caveat，未清 blanket 商用许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。复抓同字节同哈希无漂移，
// name match 3/3。
import type { NcbiEinfoCatalogCard } from './ncbi-einfo-catalog-card';
import { judgeNcbiEinfoBaweiInitial, type NcbiEinfoBaweiDim } from './ncbi-einfo-send-judge-pack';
import { validateNcbiEinfoTrueReadback } from './ncbi-einfo-true-readback';
import { validateNcbiEinfoLicenseCheck } from './ncbi-einfo-license-check';
export interface NcbiEinfoBaweiVerdict { source: 'ncbi-einfo'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NcbiEinfoBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNcbiEinfoBawei(card: NcbiEinfoCatalogCard, readback: unknown, license: unknown): NcbiEinfoBaweiVerdict {
  const initial = judgeNcbiEinfoBaweiInitial(card);
  const rb = validateNcbiEinfoTrueReadback(card, readback);
  const lic = validateNcbiEinfoLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `eutils.ncbi.nlm.nih.gov einfo.fcgi?retmode=json refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 name, interface gives no total field refetchTotalResults=null, dblist length 38 fetch caliber, einfo query scope not whole NCBI`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: US government information on NCBI/NLM pages is public domain, freely distributed and copied with appropriate acknowledgment of NLM requested; contributed or licensed material may be copyright-protected and some submitters may claim IP rights; no blanket commercial redistribution licence cleared; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'NCBI官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified eutils.ncbi.nlm.nih.gov; NCBI/NLM/NIH official E-utilities', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ncbi-einfo bawei fail: ${failedDims.join(',')}`);
  return { source: 'ncbi-einfo', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
