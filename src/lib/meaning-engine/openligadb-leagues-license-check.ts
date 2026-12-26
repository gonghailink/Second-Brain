// OpenLigaDB 许可/机构核查校验（CMD254·liudi-real-s6g3-1225）
// 许可 checked-restricted：官方 Lizenz 页载体育数据 under
// Open Database License (ODbL) 1.0，可免费使用/复制/修改/
// 再分发（含商用、含付费产品），条件为署名 OpenLigaDB、
// 衍生数据库 Share-Alike 同样 ODbL、不得技术封锁；俱乐部
// 名称/徽章/logo 与外部托管图形不在许可内。故
// commercialAll=false（非无条件一揽子）、
// attributionRequired=true。机构：OpenLigaDB 私人运营、
// 非商业社区项目（运营者见官方 Impressum，不收个人地址）。
export interface OpenligadbLeaguesLicenseCheck { source: 'openligadb-leagues'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenligadbLeaguesLicenseCheck(catalogSha256: string, lic: any): OpenligadbLeaguesLicenseCheck {
  if (!lic || lic.source !== 'openligadb-leagues' || lic.verdict !== 'checked-restricted') throw new Error('openligadb-leagues license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openligadb-leagues license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('openligadb-leagues license commercial/attribution');
  if (!String(lic.license).includes('Open Database License (ODbL) 1.0') || !String(lic.license).includes('attribution') || !String(lic.license).includes('share-alike') || !String(lic.license).includes('club names')) throw new Error('openligadb-leagues license name');
  if (!String(lic.institution).includes('OpenLigaDB') || !String(lic.institution).includes('privately operated')) throw new Error('openligadb-leagues institution');
  const urls = ['https://www.openligadb.de/lizenz', 'https://www.openligadb.de/Nutzungsbedingungen'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openligadb-leagues license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openligadb-leagues license accepted/price');
  return lic as OpenligadbLeaguesLicenseCheck;
}
