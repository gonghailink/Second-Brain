// Catalogue of Life 许可/机构核查校验（CMD254·liudi-real-s3bi-1225）
// 许可 checked：官方主页明示 unless otherwise indicated, all other
// content offered under Creative Commons Attribution 4.0
// International License（CC BY 4.0）；逐数据集 license 字段为准
// （样本 key 3 cc by / key 1000 cc by / key 1005 cc0）；
// commercialAll=false（65722 条注册表逐数据集许可不一、无一揽子
// 商用再分发声明），attributionRequired=true（cc by 样本），
// 商用逐数据集核停报掌舵人，不冒充已售卖/已验收。
// 机构 Catalogue of Life（COL Secretariat, Amsterdam；官方 API
// key 3 记录 publisher/host；主页载明 Global Core Biodata
// Resource）。诚实留痕：/about 与 /data/download 直抓 HTTP403
// 反爬挑战页，未绕过，以主页+API 记录为据。
export interface CatalogueOfLifeLicenseCheck { source: 'catalogue-of-life-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCatalogueOfLifeLicenseCheck(catalogSha256: string, lic: any): CatalogueOfLifeLicenseCheck {
  if (!lic || lic.source !== 'catalogue-of-life-datasets' || lic.verdict !== 'checked') throw new Error('catalogue-of-life license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('catalogue-of-life license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('catalogue-of-life license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Attribution 4.0') || !String(lic.license).includes('per-dataset')) throw new Error('catalogue-of-life license name');
  if (!String(lic.institution).includes('Catalogue of Life') || !String(lic.institution).includes('COL Secretariat')) throw new Error('catalogue-of-life institution');
  const urls = ['https://www.catalogueoflife.org/', 'https://api.catalogueoflife.org/dataset/3'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('catalogue-of-life license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('catalogue-of-life license accepted/price');
  return lic as CatalogueOfLifeLicenseCheck;
}
