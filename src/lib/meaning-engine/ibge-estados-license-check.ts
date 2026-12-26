// IBGE 许可/机构核查校验（CMD254·liudi-real-s2c0-1225）
// 许可 checked-restricted：官方页已抓未见 public-domain 或一揽子
// 商用再分发声明，亦未见署名义务声明。commercialAll=false，
// attributionRequired=false，商用停报掌舵人。
// 机构：Instituto Brasileiro de Geografia e Estatística (IBGE)，
// 巴西联邦统计/地理机构。注：ibge.gov.br 首页/机构页与
// servicodados 文档页探针 HTTP403 如实登记未绕过，改用
// dados.gov.br 组织页核。
export interface IbgeEstadosLicenseCheck { source: 'ibge-estados'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateIbgeEstadosLicenseCheck(catalogSha256: string, lic: any): IbgeEstadosLicenseCheck {
  if (!lic || lic.source !== 'ibge-estados' || lic.verdict !== 'checked-restricted') throw new Error('ibge-estados license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ibge-estados license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('ibge-estados license commercial/attribution');
  if (!String(lic.license).includes('no public-domain') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('ibge-estados license name');
  if (!String(lic.institution).includes('Instituto Brasileiro de Geografia e Estatística') || !String(lic.institution).includes('IBGE')) throw new Error('ibge-estados institution');
  const urls = ['https://dados.gov.br/dados/organizacoes/visualizar/instituto-brasileiro-de-geografia-e-estatistica-ibge'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ibge-estados license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ibge-estados license accepted/price');
  return lic as IbgeEstadosLicenseCheck;
}
