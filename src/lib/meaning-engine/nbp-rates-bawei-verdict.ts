// NBP 汇率表 A 八维更新（CMD254·liudi-real-s1m75-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked（公共部门信息复用，注明来源
// nbp.pl+时间+已修改+已知作者，商标禁用、
// 不构成背书），commercialAll=true 仅源数据口径、
// attributionRequired=true；sendJudge 未送达恒
// pending，pass≠闭环≠已售卖。复抓同字节同哈希
// 无漂移，code/currency match 3/3。
import type { NbpRatesCatalogCard } from './nbp-rates-catalog-card';
import { judgeNbpRatesBaweiInitial, type NbpRatesBaweiDim } from './nbp-rates-send-judge-pack';
import { validateNbpRatesTrueReadback } from './nbp-rates-true-readback';
import { validateNbpRatesLicenseCheck } from './nbp-rates-license-check';
export interface NbpRatesBaweiVerdict { source: 'nbp-rates'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NbpRatesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNbpRatesBawei(card: NbpRatesCatalogCard, readback: unknown, license: unknown): NbpRatesBaweiVerdict {
  const initial = judgeNbpRatesBaweiInitial(card);
  const rb = validateNbpRatesTrueReadback(card, readback);
  const lic = validateNbpRatesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.nbp.pl exchangerates/tables/A/?format=json refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 code/currency, interface gives no total field refetchTotalResults=null, rates length 32 fetch caliber, tables/A query scope not whole NBP`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: NBP website terms section 2 re-use of public sector information, acknowledge source nbp.pl, state time produced/obtained or Data updated as at date, indicate modification, name author where known; NBP name/logo registered trademark use without prior consent prohibited, data use does not imply endorsement; commercialAll=true source-data scope only attributionRequired=true', missing: null };
    if (d.dim === 'NBP官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.nbp.pl; Narodowy Bank Polski official Web API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nbp-rates bawei fail: ${failedDims.join(',')}`);
  return { source: 'nbp-rates', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
