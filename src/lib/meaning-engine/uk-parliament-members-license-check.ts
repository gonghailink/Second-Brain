// UK Parliament Members 许可/机构核查校验（CMD254·liudi-real-s6av-1225）
// 许可 checked：Open Parliament Licence v3.0，worldwide royalty-free
// perpetual non-exclusive，允许 copy/publish/distribute/transmit/adapt
// 并 exploit commercially and non-commercially，须署名 'Contains
// Parliamentary information licensed under the Open Parliament Licence
// v3.0.'；豁免含 personal data、Royal Arms/Crowned Portcullis、
// 第三方权利，不得暗示官方地位/背书。commercialAll=true 仅指本源
// 许可范围、attributionRequired=true，不冒充已售卖/已验收。
// 机构：UK Parliament（Members API Developer hub，© UK Parliament）。
// 诚实标注：许可页 curl 为 403 壳（1918B），许可正文经官方页抓取
// 文本核对，壳字节/sha 如实登记。
export interface UkParliamentMembersLicenseCheck { source: 'uk-parliament-members'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUkParliamentMembersLicenseCheck(catalogSha256: string, lic: any): UkParliamentMembersLicenseCheck {
  if (!lic || lic.source !== 'uk-parliament-members' || lic.verdict !== 'checked') throw new Error('uk-parliament license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('uk-parliament license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('uk-parliament license commercial/attribution');
  if (!String(lic.license).includes('Open Parliament Licence v3.0') || !String(lic.license).includes('Contains Parliamentary information licensed under the Open Parliament Licence v3.0.')) throw new Error('uk-parliament license name');
  if (!String(lic.institution).includes('UK Parliament')) throw new Error('uk-parliament institution');
  const pages = [
    { url: 'https://members-api.parliament.uk/index.html', httpStatus: 200 },
    { url: 'https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/', httpStatus: 403 },
  ];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== pages[i].url || p.httpStatus !== pages[i].httpStatus || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('uk-parliament license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('uk-parliament license accepted/price');
  return lic as UkParliamentMembersLicenseCheck;
}
