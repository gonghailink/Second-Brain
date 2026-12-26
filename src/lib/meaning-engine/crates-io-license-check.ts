// crates.io 许可/机构核查校验（CMD254·liudi-real-s3be-1225）
// 许可 checked-restricted：官方 crates.io/llms.txt 明示 API 数据
// 访问限（最高 1 次/秒、识别性 User-Agent 带联系方式、API 为
// CDN 静态文件/db dump 之外最后手段），但未明示注册表元数据
// 一揽子商用再分发许可；各 crate 代码自有许可。commercialAll
// =false、attributionRequired=false，涉商用停报掌舵人，不冒充
// 已售卖/已验收。/policies 与 /data-access SPA 路由直抓 404 空
// 壳如实登记。机构：crates.io run by the Rust project and
// supported by the Rust Foundation（llms.txt 明示）。
export interface CratesIoLicenseCheck { source: 'crates-io'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCratesIoLicenseCheck(catalogSha256: string, lic: any): CratesIoLicenseCheck {
  if (!lic || lic.source !== 'crates-io' || lic.verdict !== 'checked-restricted') throw new Error('crates-io license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('crates-io license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('crates-io license commercial/attribution');
  if (!String(lic.license).includes('no blanket commercial redistribution')) throw new Error('crates-io license name');
  if (!String(lic.institution).includes('Rust project') || !String(lic.institution).includes('Rust Foundation')) throw new Error('crates-io institution');
  const urls = ['https://crates.io/llms.txt'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('crates-io license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('crates-io license accepted/price');
  return lic as CratesIoLicenseCheck;
}
