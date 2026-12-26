// GitLab 公开项目许可/机构核查校验（CMD254·liudi-real-s3k18-1225）
// 许可 checked-restricted：GitLab API Terms 只给非独占、不可
// 转让、不可再许可、可撤销的有限 API 接入/使用权（开发与分发
// Integration），无默示许可、未明示权利全保留，不得移除专有
// 通知，不得批量采集/抓取或系统性批量导出 API Data（法律允许
// 除外），使用不取得 API/软件/所访问内容所有权；未给公开项目
// 元数据 blanket 商用再分发许可，commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构 GitLab Inc.（API Terms 明示 we/us 指 GitLab Inc.，
// company 页第二证据）。
export interface GitlabLicenseCheck { source: 'gitlab-projects'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGitlabLicenseCheck(catalogSha256: string, lic: any): GitlabLicenseCheck {
  if (!lic || lic.source !== 'gitlab-projects' || lic.verdict !== 'checked-restricted') throw new Error('gitlab license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('gitlab license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('gitlab license commercial/attribution');
  if (!String(lic.license).includes('non-transferable') || !String(lic.license).includes('no implied licenses') || !String(lic.license).includes('bulk collection or scraping') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('gitlab license name');
  if (!String(lic.institution).includes('GitLab Inc.')) throw new Error('gitlab institution');
  const urls = ['https://handbook.gitlab.com/handbook/legal/api-terms/', 'https://about.gitlab.com/company/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('gitlab license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('gitlab license accepted/price');
  return lic as GitlabLicenseCheck;
}
