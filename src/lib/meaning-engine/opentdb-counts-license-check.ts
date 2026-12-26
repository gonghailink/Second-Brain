// Open Trivia DB 全局计数许可/机构核查校验（CMD254·liudi-real-s6j8-1225）
// 许可 checked-restricted：官网 API 配置页明示 All data provided
// by the API is available under CC BY-SA 4.0 International，
// 署名+相同方式共享为条件，商用非无条件。故 commercialAll=false
// （not unconditional）、attributionRequired=true，商用停报掌舵人。
// 机构：Open Trivia DB created and maintained by PIXELTAIL
// GAMES LLC（官网首页明示），free to use user-contributed 题库。
export interface OpenTdbCountsLicenseCheck { source: 'opentdb-counts'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenTdbCountsLicenseCheck(catalogSha256: string, lic: any): OpenTdbCountsLicenseCheck {
  if (!lic || lic.source !== 'opentdb-counts' || lic.verdict !== 'checked-restricted') throw new Error('opentdb-counts license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('opentdb-counts license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('opentdb-counts license commercial/attribution');
  if (!String(lic.license).includes('CC BY-SA 4.0') || !String(lic.license).includes('not unconditional')) throw new Error('opentdb-counts license name');
  if (!String(lic.institution).includes('PIXELTAIL GAMES LLC')) throw new Error('opentdb-counts institution');
  const urls = ['https://opentdb.com/api_config.php', 'https://opentdb.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('opentdb-counts license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('opentdb-counts license accepted/price');
  return lic as OpenTdbCountsLicenseCheck;
}
