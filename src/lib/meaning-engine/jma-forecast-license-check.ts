// JMA 日本气象厅东京预报许可/机构核查校验（CMD254·liudi-real-s2m30-1225）
// 许可 checked-restricted：JMA 官网条款明示内容依公共数据利用规约
// 第1.0版（PDL1.0）利用，PDL1.0 明示商用利用可能、须记载出典、
// 与 CC BY 4.0 互换；但第三者权利须利用者自负确认，且气象业务法
// 对日本国内预报业务许可（第17条）与警报发布（第23条）另有限制，
// 故不假设 blanket 商用再分发：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。
// 机构 Japan Meteorological Agency (JMA) 日本气象厅，日本政府
// 气象机构，预报 JSON publishingOffice=気象庁（官方页实读）。
export interface JmaForecastLicenseCheck { source: 'jma-forecast'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateJmaForecastLicenseCheck(catalogSha256: string, lic: any): JmaForecastLicenseCheck {
  if (!lic || lic.source !== 'jma-forecast' || lic.verdict !== 'checked-restricted') throw new Error('jma-forecast license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('jma-forecast license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('jma-forecast license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Public Data License (Version 1.0)') || !String(lic.license).includes('commercial use is possible') || !String(lic.license).includes('cite the source') || !String(lic.license).includes('Meteorological Service Act') || !String(lic.license).includes('no blanket')) throw new Error('jma-forecast license name');
  if (!String(lic.institution).includes('Japan Meteorological Agency') || !String(lic.institution).includes('気象庁')) throw new Error('jma-forecast institution');
  const urls = ['https://www.jma.go.jp/jma/kishou/info/coment.html', 'https://www.jma.go.jp/jma/en/copyright.html', 'https://www.digital.go.jp/resources/open_data/public_data_license_v1.0'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('jma-forecast license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('jma-forecast license accepted/price');
  return lic as JmaForecastLicenseCheck;
}
