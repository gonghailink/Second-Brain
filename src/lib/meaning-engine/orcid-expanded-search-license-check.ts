// ORCID 许可/机构核查校验（CMD254·liudi-real-s6bl-1225）
// 许可 checked：官方 Terms of Use 授予公开 Record Data 的
// sublicense/reproduce/store/transmit/distribute/publicly perform/display
// 权利，含 non-commercial and commercial uses；Public Data File 按
// CC0 1.0 Universal 发布。commercialAll=true 仅公开 Record Data 范围，
// 链接材料与 ORCID 商标不在内，attributionRequired=false
// （条款未述署名义务），不冒充已售卖/已验收。
// 机构 ORCID, Inc.，运营 ORCID Registry 的非营利组织。
export interface OrcidLicenseCheck { source: 'orcid-expanded-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOrcidLicenseCheck(catalogSha256: string, lic: any): OrcidLicenseCheck {
  if (!lic || lic.source !== 'orcid-expanded-search' || lic.verdict !== 'checked') throw new Error('orcid license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('orcid license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('orcid license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0 Universal') || !String(lic.license).includes('commercial uses')) throw new Error('orcid license name');
  if (!String(lic.institution).includes('ORCID, Inc.')) throw new Error('orcid institution');
  const urls = ['https://info.orcid.org/terms-of-use/', 'https://info.orcid.org/public-data-file-use-policy/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('orcid license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('orcid license accepted/price');
  return lic as OrcidLicenseCheck;
}
