// INSPIRE 许可/机构核查校验（CMD254·liudi-real-s2bo-1225）
// 许可 checked：官方 Terms of Use 明示 INSPIRE HEP collection 全部
// metadata 可按 CC0 waiver 再用（CC0 1.0 Universal），附带 caveats：
// 不得下载 email 地址、abstracts 仅 source 为 arXiv/CERN 时可再用、
// keywords 仅符合 stated source/schema 条件时可再用；
// commercialAll=true 仅 INSPIRE HEP collection metadata 范围，
// 文章全文与受限字段不在内，attributionRequired=false
// （CC0 无署名义务），不冒充已售卖/已验收。
// 机构 INSPIRE collaboration，官方 About 页载明由 CERN、DESY、
// Fermilab、IHEP、IN2P3 与 SLAC 协作运营。
export interface InspireLicenseCheck { source: 'inspire-literature'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateInspireLicenseCheck(catalogSha256: string, lic: any): InspireLicenseCheck {
  if (!lic || lic.source !== 'inspire-literature' || lic.verdict !== 'checked') throw new Error('inspire license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('inspire license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('inspire license commercial/attribution');
  if (!String(lic.license).includes('CC0') || !String(lic.license).includes('metadata')) throw new Error('inspire license name');
  if (!String(lic.institution).includes('INSPIRE collaboration') || !String(lic.institution).includes('CERN')) throw new Error('inspire institution');
  const urls = ['https://help.inspirehep.net/knowledge-base/terms-of-use/', 'https://help.inspirehep.net/knowledge-base/about-inspire/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('inspire license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('inspire license accepted/price');
  return lic as InspireLicenseCheck;
}
