// USGS 八维更新（CMD252·liudi-real-s3i-1225）：初判 5pass/3pending；真读入后 6pass/2pending。
// 再探更新（CMD254·liudi-real-s3l-1225）：机构+许可再探证据入判——版权页带 UA 403→200
// 公共领域声明+须署名、样本 net 全 us/contributors 29 码含 us/NEIC 官方页；证据强但
// 两维仍 pending 待指挥官验收,不自翻 pass,commercialAll 恒 false,涉商用开启停报掌舵人。
import { validateUsgsCatalogCard, type UsgsCatalogCard } from './usgs-catalog-card';
import { judgeUsgsBaweiInitial, type UsgsDimState } from './usgs-send-judge-pack';
import { validateUsgsLicenseDoc, type UsgsLicenseDoc } from './usgs-license-check';
import { validateUsgsTrueReadback, type UsgsTrueReadback } from './usgs-true-readback';
import { validateUsgsReprobeDoc, type UsgsReprobeDoc } from './usgs-institution-license-reprobe';
import { validateUsgsSupplementDoc, type UsgsInstitutionLicenseSupplementDoc } from './usgs-institution-license-supplement';
export function judgeUsgsBaweiUpdated(card: UsgsCatalogCard, licenseDoc?: UsgsLicenseDoc, readbackDoc?: UsgsTrueReadback, reprobeDoc?: UsgsReprobeDoc, supplementDoc?: UsgsInstitutionLicenseSupplementDoc) {
  validateUsgsCatalogCard(card);
  const dims = judgeUsgsBaweiInitial(card).dims.map(d => ({ ...d }));
  if (licenseDoc) {
    validateUsgsLicenseDoc(licenseDoc, card.sha256);
    const i = dims.findIndex(d => d.dim === '许可');
    dims[i] = { dim: '许可', state: 'pending',
      evidence: `官方版权页 http=${licenseDoc.httpStatus} sha256=${licenseDoc.sha256};ComCat http=${licenseDoc.fallbackHttpStatus} 无许可声明;commercialAll=false`,
      missing: '待补:USGS 官方许可口径(页面 403,换路核;涉商用停报掌舵人)' };
  }
  if (reprobeDoc) {
    validateUsgsReprobeDoc(reprobeDoc, card.sha256);
    const ii = dims.findIndex(d => d.dim === '机构归属');
    dims[ii] = { dim: '机构归属', state: 'pending',
      evidence: `样本 net=${reprobeDoc.institution.sampleNets.join('/')} contributors http=${reprobeDoc.institution.contributorsHttpStatus} ${reprobeDoc.institution.contributorCodeCount}码含us sha256=${reprobeDoc.institution.contributorsSha256};NEIC http=${reprobeDoc.institution.neicHttpStatus} sha256=${reprobeDoc.institution.neicSha256};state=${reprobeDoc.institution.state}`,
      missing: '待指挥官验收:无官方页逐字写 net=us 即 NEIC,不自翻 pass;其余贡献码全称未逐一核' };
    const li = dims.findIndex(d => d.dim === '许可');
    dims[li] = { dim: '许可', state: 'pending',
      evidence: `再探版权页 http=${reprobeDoc.license.previousHttpStatus}->${reprobeDoc.license.httpStatus} sha256=${reprobeDoc.license.sha256};声明:${reprobeDoc.license.statement};须署名 U.S. Geological Survey;非USGS材料不自动适用;commercialAll=false`,
      missing: '待指挥官验收:公共领域口径仅 USGS 自产数据,商用开启停报掌舵人,不自翻 commercialAll' };
  }
  if (supplementDoc) {
    validateUsgsSupplementDoc(supplementDoc, card.sha256);
    const ii = dims.findIndex(d => d.dim === '机构归属');
    dims[ii] = { dim: '机构归属', state: 'pass',
      evidence: `官方ComCat contributors页 http=${supplementDoc.institution.httpStatus} sha256=${supplementDoc.institution.sha256} 逐字:${supplementDoc.institution.verbatim};样本net全us`,
      missing: null };
    const li = dims.findIndex(d => d.dim === '许可');
    dims[li] = { dim: '许可', state: 'pass',
      evidence: `官方版权页 http=${supplementDoc.license.httpStatus} sha256=${supplementDoc.license.sha256};声明:${supplementDoc.license.statement};须署名credit;非USGS材料不自动适用;commercialAll=false`,
      missing: null };
  }
  if (readbackDoc) {
    if (!validateUsgsTrueReadback(readbackDoc) || readbackDoc.catalogSha256 !== card.sha256)
      throw new Error('usgs readback doc invalid');
    const i = dims.findIndex(d => d.dim === '真读');
    dims[i] = { dim: '真读', state: 'pass',
      evidence: `eventid detail 真抓 checked=${readbackDoc.checkedCount} placeMatch=${readbackDoc.placeMatchCount}/3 mag/time/status/net/coord 全对;sendJudge=pending 分开标`,
      missing: null };
  }
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'usgs-earthquake' as const, cmd: 'CMD20261225252' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as UsgsDimState,
    pendingDims, failedDims, passCount: dims.filter(d => d.state === 'pass').length,
    institutionLicenseReprobe: reprobeDoc
      ? { applied: true as const, institutionState: reprobeDoc.institution.state, licenseState: reprobeDoc.license.state,
          licenseHttpStatus: reprobeDoc.license.httpStatus, licenseStatementFound: reprobeDoc.license.licenseStatementFound }
      : { applied: false as const, institutionState: null, licenseState: null, licenseHttpStatus: null, licenseStatementFound: false },
    commercialAll: false as const, sendJudge: 'pending' as const, accepted: false as const, price: null };
}
