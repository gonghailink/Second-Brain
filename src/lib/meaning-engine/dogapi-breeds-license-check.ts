// Dog API 犬种许可/机构核查校验（CMD254·liudi-real-s2e6-1225）
// 许可 checked-restricted：官方 Terms of Use 载 API 只可
// personal, non-commercial purposes only，须 prominent
// attribution "Powered by Dog API"；官网载代码 MIT licensed，
// 但未给 API 数据一揽子商用再分发声明。故
// commercialAll=false、attributionRequired=true，商用停报
// 掌舵人。机构：Dog API by kinduff，自 2016 年运营。
export interface DogapiBreedsLicenseCheck { source: 'dogapi-breeds'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDogapiBreedsLicenseCheck(catalogSha256: string, lic: any): DogapiBreedsLicenseCheck {
  if (!lic || lic.source !== 'dogapi-breeds' || lic.verdict !== 'checked-restricted') throw new Error('dogapi-breeds license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('dogapi-breeds license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('dogapi-breeds license commercial/attribution');
  if (!String(lic.license).includes('non-commercial') || !String(lic.license).includes('Powered by Dog API') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('dogapi-breeds license name');
  if (!String(lic.institution).includes('Dog API') || !String(lic.institution).includes('kinduff')) throw new Error('dogapi-breeds institution');
  const urls = ['https://dogapi.dog/', 'https://dogapi.dog/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('dogapi-breeds license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('dogapi-breeds license accepted/price');
  return lic as DogapiBreedsLicenseCheck;
}
