// Bright Sky DWD气象站源目录 许可/机构核查校验（CMD254·liudi-real-s2m73-1225）
// 许可 checked：Bright Sky 条款明示 free-to-use for all
// purposes，取数适用 DWD Terms of Use；DWD 法律声明
// 开放空间数据/高价值数据集可按 CC BY 4.0 复用、须
// 署名来源，第三方权利内容另标排除。commercialAll=true
// 仅源数据口径、attributionRequired=true，pass≠已售卖。
// 机构 Jakob de Maeyer 的 Bright Sky 开源项目（软件 MIT），
// 数据源 Deutscher Wetterdienst (DWD) Open Data。
export interface BrightskySourcesLicenseCheck { source: 'brightsky-sources'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateBrightskySourcesLicenseCheck(catalogSha256: string, lic: any): BrightskySourcesLicenseCheck {
  if (!lic || lic.source !== 'brightsky-sources' || lic.verdict !== 'checked') throw new Error('brightsky-sources license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('brightsky-sources license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('brightsky-sources license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('free-to-use for all purposes') || !String(lic.license).includes('CC BY 4.0')) throw new Error('brightsky-sources license name');
  if (!String(lic.institution).includes('Jakob de Maeyer') || !String(lic.institution).includes('Deutscher Wetterdienst')) throw new Error('brightsky-sources institution');
  const urls = ['https://brightsky.dev/', 'https://www.dwd.de/EN/service/legal_notice/legal_notice.html', 'https://api.github.com/repos/jdemaeyer/brightsky'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('brightsky-sources license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('brightsky-sources license accepted/price');
  return lic as BrightskySourcesLicenseCheck;
}
