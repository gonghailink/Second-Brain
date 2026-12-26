// 意义引擎 EuropePMC 八维初判（CMD252·liudi-real-s3e-1225）
// 照目录卡+许可核+真读回读真证据逐维判;缺维标待补不垫数。
// 许可维 pass=逐篇已核(不等于可商用);commercialAll 单列。sendJudge 未送达分开标。
import { validateEuropePmcCatalogCard, type EuropePmcCatalogCard } from './europepmc-catalog-card';
import { validateEuropePmcLicenseDoc } from './europepmc-license-check';
export type EuropePmcDimState = 'pass' | 'pending' | 'fail';
export interface EuropePmcBaweiDim { dim: string; state: EuropePmcDimState; evidence: string; missing: string | null }
export function judgeEuropePmcBaweiInitial(card: EuropePmcCatalogCard, licenseDoc?: any, readbackDoc?: any) {
  validateEuropePmcCatalogCard(card);
  const entries = card.entries;
  let licenseState: EuropePmcDimState = 'pending';
  let licenseEvidence = '许可未核:目录卡 isOpenAccess 全 N,逐篇 licence 待核';
  let authorState: EuropePmcDimState = 'pending';
  let authorEvidence = `目录卡 authorString 齐(${entries.length} 条),机构未登记`;
  if (licenseDoc) {
    validateEuropePmcLicenseDoc(licenseDoc, card.sha256);
    const idsOk = licenseDoc.entries.every((e: any, i: number) => e.id === entries[i].id && e.doi === entries[i].doi);
    licenseState = idsOk && licenseDoc.summary.verdict === 'checked' ? 'pass' : 'fail';
    licenseEvidence = `逐篇已核 total=${licenseDoc.summary.total} openAccess=${licenseDoc.summary.openAccess} notOpenAccess=${licenseDoc.summary.notOpenAccess} commercialAll=${licenseDoc.summary.commercialAll}(已核不等于可商用)`;
    const authors = licenseDoc.entries.reduce((n: number, e: any) => n + e.authorCount, 0);
    const aff = licenseDoc.entries.every((e: any) => e.affiliationPresent);
    authorState = idsOk && authors > 0 && aff ? 'pass' : 'pending';
    authorEvidence = `作者 ${authors} 人(${licenseDoc.entries.map((e: any) => e.authorCount).join('+')}) 机构 ${aff ? 'present' : 'pending'}`;
  }
  let readState: EuropePmcDimState = 'pending';
  let readEvidence = '目录卡 trueReadback=pending,尚未真读回读';
  if (readbackDoc) {
    const ok = readbackDoc.catalogSha256 === card.sha256 && readbackDoc.trueReadback === 'done'
      && readbackDoc.titleMatchCount === 3 && readbackDoc.checkedCount === 3;
    readState = ok ? 'pass' : 'fail';
    readEvidence = `EXT_ID 真抓 checked=${readbackDoc.checkedCount} titleMatch=${readbackDoc.titleMatchCount}/3 trueReadback=${readbackDoc.trueReadback};sendJudge=pending 分开标`;
  }
  const dims: EuropePmcBaweiDim[] = [
    { dim: '来源', state: card.httpStatus === 200 && /^[0-9a-f]{64}$/.test(card.sha256) ? 'pass' : 'fail',
      evidence: `source=${card.source} http=${card.httpStatus} bytes=${card.bytes} sha256=${card.sha256}`, missing: null },
    { dim: '时间', state: !!card.fetchedAt && entries.every(e => /^\d{4}$/.test(e.pubYear)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${card.fetchedAt} pubYear=${entries.map(e => e.pubYear).join(',')}`, missing: null },
    { dim: '作者机构', state: authorState, evidence: authorEvidence,
      missing: authorState === 'pass' ? null : '待补:逐条机构(回原文核)' },
    { dim: '可复现', state: card.endpoint.includes('ebi.ac.uk/europepmc') && card.query.includes('artificial intelligence agents') ? 'pass' : 'fail',
      evidence: `endpoint=${card.endpoint} query=${card.query} sha256=${card.sha256}`, missing: null },
    { dim: '许可', state: licenseState, evidence: licenseEvidence,
      missing: licenseState === 'pass' ? null : '待补:逐篇 licence 核查' },
    { dim: 'EuropePMC官方', state: card.door === 'official-open-api' && entries.every(e => e.url === `https://europepmc.org/article/${e.source}/${e.id}`) ? 'pass' : 'fail',
      evidence: `door=${card.door} urls=${entries.map(e => e.url).join(',')}`, missing: null },
    { dim: '与查询相关', state: card.sampleCount === 3 && card.totalResults > 0 && entries.every(e => /artificial intelligence/i.test(e.title)) ? 'pass' : 'fail',
      evidence: `totalResults=${card.totalResults} sampleCount=${card.sampleCount} journals=${entries.map(e => e.journal).join(' | ')}`, missing: null },
    { dim: '真读', state: readState, evidence: readEvidence,
      missing: readState === 'pass' ? null : '待补:真读回读' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return {
    source: 'europepmc' as const, cmd: 'CMD20261225252' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as EuropePmcDimState,
    pendingDims, failedDims, passCount: dims.filter(d => d.state === 'pass').length,
    commercialAll: licenseDoc ? licenseDoc.summary.commercialAll : false,
    sendJudge: 'pending' as const, accepted: false as const, price: null,
  };
}
