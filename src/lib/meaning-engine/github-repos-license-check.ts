// GitHub 仓库许可/机构核查校验（CMD254·liudi-real-s3ao-1225）
// 机构：GitHub, Inc. 平台；仓库属各 owner（morluto User /
// freeCodeCamp Organization / openclaw）。
// 许可 checked-restricted：各仓库 MIT / BSD-3-Clause（保留声明）；
// GitHub Terms 公开仓库 lawful access 不限制、API Terms 限速、
// 不得售卖用户个人信息。commercialAll=false 非无条件，涉商用停报掌舵人。
export interface GithubReposLicenseCheck { source: 'github-repos'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGithubReposLicenseCheck(catalogSha256: string, lic: any): GithubReposLicenseCheck {
  if (!lic || lic.source !== 'github-repos' || lic.verdict !== 'checked-restricted') throw new Error('github-repos license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('github-repos license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('github-repos license commercial/attribution');
  if (!String(lic.license).includes('MIT') || !String(lic.license).includes('BSD-3-Clause')) throw new Error('github-repos license name');
  if (!String(lic.institution).includes('GitHub, Inc.')) throw new Error('github-repos institution');
  const urls = ['https://docs.github.com/en/site-policy/github-terms/github-terms-of-service'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('github-repos license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('github-repos license accepted/price');
  return lic as GithubReposLicenseCheck;
}
