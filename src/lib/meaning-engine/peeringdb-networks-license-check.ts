// PeeringDB 互联网络许可/机构核查校验（CMD254·liudi-real-s3i2-1225）
// 许可 checked-restricted：Acceptable Use Policy 明示除经
// PeeringDB 批准的互联网运营用途外，数据不得复制/传输，
// 不得批量转交，全量下载仅限互联网运营问题、
// 不含任何商业应用；无一揽子商用再分发声明、
// 未明示署名要求。故 commercialAll=false、
// attributionRequired=false，商用停报掌舵人。
// 机构：PeeringDB (peeringdb.com)。
export interface PeeringdbNetworksLicenseCheck { source: 'peeringdb-networks'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePeeringdbNetworksLicenseCheck(catalogSha256: string, lic: any): PeeringdbNetworksLicenseCheck {
  if (!lic || lic.source !== 'peeringdb-networks' || lic.verdict !== 'checked-restricted') throw new Error('peeringdb-networks license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('peeringdb-networks license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('peeringdb-networks license commercial/attribution');
  if (!String(lic.license).includes('Acceptable Use Policy') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('peeringdb-networks license name');
  if (!String(lic.institution).includes('PeeringDB')) throw new Error('peeringdb-networks institution');
  const urls = ['https://www.peeringdb.com/aup', 'https://www.peeringdb.com/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('peeringdb-networks license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('peeringdb-networks license accepted/price');
  return lic as PeeringdbNetworksLicenseCheck;
}
