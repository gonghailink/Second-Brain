// Docker Hub 仓库搜索许可/机构核查校验（CMD254·liudi-real-s6d7-1225）
// 许可 checked-restricted：Docker Terms of Use 管辖 Docker Hub
// 含匿名 Free Hub Access；自动化访问仅许经文档 API 并在公布限额
// 内；Docker Images 仅许免费捆绑/并入自有软件产品再分发、不得
// 单独再分发；用户内容/镜像权利逐仓库核。无无条件商用再分发，
// commercialAll=false，无署名义务声明 attributionRequired=false，
// 商用停报掌舵人。机构：Docker, Inc.（条款与 Docs 核）。
export interface DockerHubRepositoriesLicenseCheck { source: 'docker-hub-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDockerHubRepositoriesLicenseCheck(catalogSha256: string, lic: any): DockerHubRepositoriesLicenseCheck {
  if (!lic || lic.source !== 'docker-hub-repositories' || lic.verdict !== 'checked-restricted') throw new Error('docker-hub-repositories license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('docker-hub-repositories license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('docker-hub-repositories license commercial/attribution');
  if (!String(lic.license).includes('Docker Terms of Use') || !String(lic.license).includes('documented APIs') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('docker-hub-repositories license name');
  if (!String(lic.institution).includes('Docker, Inc.')) throw new Error('docker-hub-repositories institution');
  const urls = ['https://www.docker.com/legal/docker-terms-use/', 'https://docs.docker.com/docker-hub/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('docker-hub-repositories license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('docker-hub-repositories license accepted/price');
  return lic as DockerHubRepositoriesLicenseCheck;
}
