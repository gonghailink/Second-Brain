// Bitbucket 公开仓库目录许可/机构核查校验（CMD254·liudi-real-s2m26-1225）
// 许可 checked-restricted：Atlassian Customer Agreement 第13节
// Ownership 明示除协议明示外双方互不授予知识产权权利/许可，
// Customer 拥有 Customer Data 与 Customer Materials 的全部
// 知识产权；仓库内容与元数据权利归工作区/仓库所有者、按各自
// 许可，未见 Bitbucket API 仓库元数据 blanket 再分发许可。
// 故不假设 blanket 商用：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。
// 机构 Atlassian Bitbucket Cloud（bitbucket.org），Atlassian
// 运营的代码托管与协作产品（官方首页实读）。
export interface BitbucketRepositoriesLicenseCheck { source: 'bitbucket-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateBitbucketRepositoriesLicenseCheck(catalogSha256: string, lic: any): BitbucketRepositoriesLicenseCheck {
  if (!lic || lic.source !== 'bitbucket-repositories' || lic.verdict !== 'checked-restricted') throw new Error('bitbucket-repositories license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('bitbucket-repositories license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('bitbucket-repositories license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Ownership') || !String(lic.license).includes('Customer Data') || !String(lic.license).includes('no blanket')) throw new Error('bitbucket-repositories license name');
  if (!String(lic.institution).includes('Atlassian') || !String(lic.institution).includes('Bitbucket')) throw new Error('bitbucket-repositories institution');
  const urls = ['https://www.atlassian.com/legal/atlassian-customer-agreement', 'https://bitbucket.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('bitbucket-repositories license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('bitbucket-repositories license accepted/price');
  return lic as BitbucketRepositoriesLicenseCheck;
}
