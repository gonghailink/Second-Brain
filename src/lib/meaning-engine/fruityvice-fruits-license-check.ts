// Fruityvice 水果许可/机构核查校验（CMD254·liudi-real-s1i5-1225）
// 许可 checked-restricted：官网明示 webservice completely free
// to use and contribute to，但无一揽子商用再分发声明、
// 未明示署名要求。故 commercialAll=false、
// attributionRequired=false，商用停报掌舵人。
// 机构：Fruityvice (fruityvice.com)。
export interface FruityviceFruitsLicenseCheck { source: 'fruityvice-fruits'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFruityviceFruitsLicenseCheck(catalogSha256: string, lic: any): FruityviceFruitsLicenseCheck {
  if (!lic || lic.source !== 'fruityvice-fruits' || lic.verdict !== 'checked-restricted') throw new Error('fruityvice-fruits license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('fruityvice-fruits license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('fruityvice-fruits license commercial/attribution');
  if (!String(lic.license).includes('free to use') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('fruityvice-fruits license name');
  if (!String(lic.institution).includes('Fruityvice')) throw new Error('fruityvice-fruits institution');
  const urls = ['https://www.fruityvice.com/', 'https://www.fruityvice.com/doc/index.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('fruityvice-fruits license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('fruityvice-fruits license accepted/price');
  return lic as FruityviceFruitsLicenseCheck;
}
