// OpenAIRE 出版物检索许可/机构核查校验（CMD254·liudi-real-s3d0-1225）
// 许可 checked-restricted：OpenAIRE 服务条款 v1.3 载除另有明确规定外
// 全部服务内容以 Creative Commons Attribution-ShareAlike 4.0
// International (CC BY-SA 4.0) 或后续版本授权，逐记录权利/第三方内容
// 可另有规定；无无条件商用再分发，commercialAll=false、
// attributionRequired=true，商用停报掌舵人。机构：OpenAIRE AMKE，
// api.openaire.eu 官方 search publications API（条款页+API 首页核；
// www.openaire.eu/about-openaire 探针 404 如实登记未绕）。
export interface OpenaireLicenseCheck { source: 'openaire-publications'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenaireLicenseCheck(catalogSha256: string, lic: any): OpenaireLicenseCheck {
  if (!lic || lic.source !== 'openaire-publications' || lic.verdict !== 'checked-restricted') throw new Error('openaire-publications license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openaire-publications license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('openaire-publications license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Attribution-ShareAlike 4.0') || !String(lic.license).includes('unless otherwise specifically stipulated') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('openaire-publications license name');
  if (!String(lic.institution).includes('OpenAIRE AMKE')) throw new Error('openaire-publications institution');
  const urls = ['https://www.openaire.eu/terms-of-use', 'https://api.openaire.eu/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openaire-publications license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openaire-publications license accepted/price');
  return lic as OpenaireLicenseCheck;
}
