// FSA 食品卫生评级许可/机构核查校验（CMD254·liudi-real-s3aw-1225）
// 许可 checked：FSA 条款页明示 "Use of proprietary food hygiene
// ratings information and services is subject to the terms of the
// Open Government Licence (OGL)"，OGL 允许复制/发布/分发/改编并
// exploit commercially and non-commercially，须署名；评级复检
// 后会变，须用当前评级或标更新日期，展示无效/不准评级可能构成
// 违法；FHRS 图像与 FSA logo 为注册商标不含、不得暗示背书。
// commercialAll=true 仅指本源许可范围、attributionRequired=true，
// 不冒充已售卖/已验收。机构：Food Standards Agency（ratings
// 站点标题/页眉 "Food Standards Agency - Frontpage"，open-data
// 页明示免费服务、无须注册、条款适用）。
export interface FsaRatingsLicenseCheck { source: 'fsa-ratings'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFsaRatingsLicenseCheck(catalogSha256: string, lic: any): FsaRatingsLicenseCheck {
  if (!lic || lic.source !== 'fsa-ratings' || lic.verdict !== 'checked') throw new Error('fsa license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('fsa license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('fsa license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence (OGL)')) throw new Error('fsa license name');
  if (!String(lic.institution).includes('Food Standards Agency')) throw new Error('fsa institution');
  const pages = [
    { url: 'https://ratings.food.gov.uk/terms-and-conditions', httpStatus: 200 },
    { url: 'https://ratings.food.gov.uk/open-data', httpStatus: 200 },
    { url: 'https://ratings.food.gov.uk/', httpStatus: 200 },
  ];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== pages[i].url || p.httpStatus !== pages[i].httpStatus || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('fsa license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('fsa license accepted/price');
  return lic as FsaRatingsLicenseCheck;
}
