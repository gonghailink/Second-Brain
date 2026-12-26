// NBP 汇率表 A 许可/机构核查校验（CMD254·liudi-real-s1m75-1225）
// 许可 checked（仅源数据口径）：NBP 网站条款
// §2 公共部门信息复用——除另有条件外，复用须
// 注明来源“nbp.pl”、注明信息产生/取得时间或
// “Data updated as at DD.MM.YYYY”、注明已修改、
// 已知作者时注明作者；NBP 名称/标识为注册商标
// 未经事先同意禁用，数据使用不构成 NBP 背书。
// commercialAll=true（源数据口径）、
// attributionRequired=true。机构 Narodowy Bank Polski。
export interface NbpRatesLicenseCheck { source: 'nbp-rates'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNbpRatesLicenseCheck(catalogSha256: string, lic: any): NbpRatesLicenseCheck {
  if (!lic || lic.source !== 'nbp-rates' || lic.verdict !== 'checked') throw new Error('nbp-rates license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nbp-rates license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('nbp-rates license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('public sector information') || !String(lic.license).includes('nbp.pl') || !String(lic.license).includes('trademark')) throw new Error('nbp-rates license name');
  if (!String(lic.institution).includes('Narodowy Bank Polski')) throw new Error('nbp-rates institution');
  const urls = ['https://static.nbp.pl/dokumenty/regulaminy/regulamin_nbppl_en.pdf', 'https://api.nbp.pl/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nbp-rates license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nbp-rates license accepted/price');
  return lic as NbpRatesLicenseCheck;
}
