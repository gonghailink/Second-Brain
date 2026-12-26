// ECCC 加拿大气候站 许可/机构核查校验（CMD254·liudi-real-s1m83-1225）
// 许可 checked：Environment and Climate Change Canada Data Services
// End-use Licence v2.1.1 明示全球免版税永久非独占许可、含商用，
// 可复制/修改/发布/分发作任何合法用途，须署名来源并尽量链接许可；
// 豁免个人信息、未授权第三方权利、名称/徽标/logo 与其他知识产权，
// 非背书。commercialAll=true 仅限本源样本字段、
// attributionRequired=true，非售卖非验收。
// 机构 Environment and Climate Change Canada (ECCC)，
// Meteorological Service of Canada (MSC) GeoMet api.weather.gc.ca。
export interface EcccClimateStationsLicenseCheck { source: 'eccc-climate-stations'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; commercialNote: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEcccClimateStationsLicenseCheck(catalogSha256: string, lic: any): EcccClimateStationsLicenseCheck {
  if (!lic || lic.source !== 'eccc-climate-stations' || lic.verdict !== 'checked') throw new Error('eccc-climate-stations license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('eccc-climate-stations license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('eccc-climate-stations license commercial/attribution');
  if (!String(lic.license).includes('End-use Licence v2.1.1') || !String(lic.license).includes('including for commercial purposes') || !String(lic.commercialNote).includes('only for this source sampled') || !String(lic.commercialNote).includes('not sold')) throw new Error('eccc-climate-stations license name');
  if (!String(lic.institution).includes('Environment and Climate Change Canada')) throw new Error('eccc-climate-stations institution');
  const urls = ['https://eccc-msc.github.io/open-data/en/licence/', 'https://www.canada.ca/en/environment-climate-change/services/weather-general-tools-resources/weather-tools-specialized-data.html'];
  const bytes = [93548, 31610];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || p.bytes !== bytes[i] || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('eccc-climate-stations license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('eccc-climate-stations license accepted/price');
  return lic as EcccClimateStationsLicenseCheck;
}
