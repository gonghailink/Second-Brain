// Arch Linux 软件包搜索许可/机构核查校验（CMD254·liudi-real-s6k11-1225）
// 许可 checked-restricted：官方 About/Packages 页未给软件包元数据
// blanket 开放/再分发许可；逐包自有许可（样本 BSD-3-Clause/MIT/
// GPL-3.0-or-later，声明与 copyleft 条款逐包治理）；名称/徽标
// 商标保留。commercialAll=false 商用再分发停报掌舵人，
// attributionRequired=true（来源+逐包声明保守口径）。
// 机构：Arch Linux 项目（独立开发发行版；About 页版权 Judd Vinet、
// Aaron Griffin、Levente Polyák，名称与徽标为认可商标）。
export interface ArchLinuxLicenseCheck { source: 'archlinux-packages'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateArchLinuxLicenseCheck(catalogSha256: string, lic: any): ArchLinuxLicenseCheck {
  if (!lic || lic.source !== 'archlinux-packages' || lic.verdict !== 'checked-restricted') throw new Error('archlinux license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('archlinux license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('archlinux license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('each package')) throw new Error('archlinux license name');
  if (!String(lic.institution).includes('Arch Linux project') || !String(lic.institution).includes('trademark')) throw new Error('archlinux institution');
  const urls = ['https://archlinux.org/about/', 'https://archlinux.org/packages/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('archlinux license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('archlinux license accepted/price');
  return lic as ArchLinuxLicenseCheck;
}
