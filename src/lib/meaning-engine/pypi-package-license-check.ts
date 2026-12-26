// PyPI 包元数据许可/机构核查校验（CMD254·liudi-real-s6k19-1225）
// 许可 checked-restricted：官方 Terms of Use 明示上传内容按逐包 Included
// License 授予 PSF 原样分发，未给包元数据 blanket 商用再分发许可；
// commercialAll=false、attributionRequired=true，商用停报掌舵人。
// 机构 Python Software Foundation (PSF)。
export interface PypiLicenseCheck { source: 'pypi-package'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePypiLicenseCheck(catalogSha256: string, lic: any): PypiLicenseCheck {
  if (!lic || lic.source !== 'pypi-package' || lic.verdict !== 'checked-restricted') throw new Error('pypi license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('pypi license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('pypi license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Included License')) throw new Error('pypi license name');
  if (!String(lic.institution).includes('Python Software Foundation') || !String(lic.institution).includes('PSF')) throw new Error('pypi institution');
  const urls = ['https://pypi.org/policy/terms-of-use/', 'https://www.python.org/psf/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('pypi license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('pypi license accepted/price');
  return lic as PypiLicenseCheck;
}
