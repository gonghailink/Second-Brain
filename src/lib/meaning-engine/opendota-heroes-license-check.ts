// OpenDota 许可/机构核查校验（CMD254·liudi-real-s6h2-1225）
// 许可 checked-restricted：odota/core 官方仓 MIT License
// Copyright (c) 2018 The OpenDota Project（软件许可，须保留
// 版权与许可声明），仓 README 载 raw data comes from the
// WebAPI provided by Valve、public deployment maintained by
// The OpenDota Project，未给英雄名录数据一揽子商用再分发
// 声明。故 commercialAll=false（非无条件一揽子）、
// attributionRequired=true（MIT 声明保留），商用停报掌舵人。
// 机构：The OpenDota Project。
export interface OpendotaHeroesLicenseCheck { source: 'opendota-heroes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpendotaHeroesLicenseCheck(catalogSha256: string, lic: any): OpendotaHeroesLicenseCheck {
  if (!lic || lic.source !== 'opendota-heroes' || lic.verdict !== 'checked-restricted') throw new Error('opendota-heroes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('opendota-heroes license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('opendota-heroes license commercial/attribution');
  if (!String(lic.license).includes('MIT License') || !String(lic.license).includes('The OpenDota Project') || !String(lic.license).includes('Valve')) throw new Error('opendota-heroes license name');
  if (!String(lic.institution).includes('The OpenDota Project')) throw new Error('opendota-heroes institution');
  const urls = ['https://raw.githubusercontent.com/odota/core/master/LICENSE', 'https://github.com/odota/core'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('opendota-heroes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('opendota-heroes license accepted/price');
  return lic as OpendotaHeroesLicenseCheck;
}
