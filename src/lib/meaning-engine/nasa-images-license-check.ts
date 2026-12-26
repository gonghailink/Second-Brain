// NASA 许可核查校验（CMD254·liudi-real-s6ab-1225）
// nasa.gov/nasa-brand-center/images-and-media：NASA 内容一般不受美国版权、
// 教育/信息用途可用、须署名 NASA 为来源、不得暗示背书；第三方版权材料标注除外、
// NASA 徽标/标识非公有领域。商用未明示，commercialAll=false，涉商用停报掌舵人。
export interface NasaLicenseCheck { source: 'nasa-images'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNasaLicenseCheck(catalogSha256: string, lic: any): NasaLicenseCheck {
  if (!lic || lic.source !== 'nasa-images' || lic.verdict !== 'checked-restricted') throw new Error('nasa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nasa license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nasa license commercial/attribution');
  if (!String(lic.license).includes('not subject to copyright')) throw new Error('nasa license name');
  const urls = ['https://www.nasa.gov/nasa-brand-center/images-and-media/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nasa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nasa license accepted/price');
  return lic as NasaLicenseCheck;
}
