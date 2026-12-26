// MLB 球队许可/机构核查校验（CMD254·liudi-real-s1bd-1225）
// 许可 checked-restricted：样本 copyright 指向官方
// gdx.mlb.com/components/copyright.txt 明示 Materials 为 MLB
// Advanced Media, L.P. 专有内容，仅个人、非商用、非批量使用，
// 其他使用未经 MLBAM 事先书面授权禁止，商用禁止除非明示授权。
// commercialAll=false，涉商用/付费授权停报掌舵人；条款未设署名
// 义务 attributionRequired=false，不冒充已售卖/已验收。
// 机构：MLB Advanced Media, L.P. (MLBAM)。
export interface MlbTeamsLicenseCheck { source: 'mlb-teams'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMlbTeamsLicenseCheck(catalogSha256: string, lic: any): MlbTeamsLicenseCheck {
  if (!lic || lic.source !== 'mlb-teams' || lic.verdict !== 'checked-restricted') throw new Error('mlb-teams license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('mlb-teams license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('mlb-teams license commercial/attribution');
  if (!String(lic.license).includes('non-commercial') || !String(lic.license).includes('MLBAM')) throw new Error('mlb-teams license name');
  if (!String(lic.institution).includes('MLB Advanced Media')) throw new Error('mlb-teams institution');
  const urls = ['http://gdx.mlb.com/components/copyright.txt', 'https://www.mlb.com/official-information/about-mlb'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('mlb-teams license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('mlb-teams license accepted/price');
  return lic as MlbTeamsLicenseCheck;
}
