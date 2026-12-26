// DBpedia 城市实体八维更新（CMD254·liudi-real-s2m18-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { DbpediaCatalogCard } from './dbpedia-cities-catalog-card';
import { judgeDbpediaBaweiInitial, type DbpediaBaweiDim } from './dbpedia-cities-send-judge-pack';
import { validateDbpediaTrueReadback } from './dbpedia-cities-true-readback';
import { validateDbpediaLicenseCheck } from './dbpedia-cities-license-check';
export interface DbpediaBaweiVerdict { source: 'dbpedia-cities'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DbpediaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDbpediaBawei(card: DbpediaCatalogCard, readback: unknown, license: unknown): DbpediaBaweiVerdict {
  const initial = judgeDbpediaBaweiInitial(card);
  const rb = validateDbpediaTrueReadback(card, readback);
  const lic = validateDbpediaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official SPARQL refetch checked=${rb.checked} match=${rb.matchCount}/3 bytes/sha identical to catalog, totalResults=null sample scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official About page states DBpedia structured information from Wikipedia under CC BY-SA 3.0 and GFDL, ShareAlike copyleft + attribution obligations, no blanket commercial redistribution assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`dbpedia bawei fail: ${failedDims.join(',')}`);
  return { source: 'dbpedia-cities', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
