// NASA 系外行星档案 ps 表许可/机构核查校验（CMD254·liudi-real-s1m31-1225）
// 许可 checked-restricted：官方 Acknowledgements 页要求使用档案服务
// 的出版物致谢 Caltech 依 NASA 合同运营、具体文献引用另行致谢；
// 官方页未见 ps 表元数据 blanket 商用再分发许可，故不假设 blanket
// 商用：commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 NASA Exoplanet Archive，Caltech/IPAC 依 NASA 合同、
// Exoplanet Exploration Program 下运营（官方页实读）。
export interface ExoplanetArchivePsLicenseCheck { source: 'exoplanet-archive-ps'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateExoplanetArchivePsLicenseCheck(catalogSha256: string, lic: any): ExoplanetArchivePsLicenseCheck {
  if (!lic || lic.source !== 'exoplanet-archive-ps' || lic.verdict !== 'checked-restricted') throw new Error('exoplanet-archive-ps license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('exoplanet-archive-ps license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('exoplanet-archive-ps license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('acknowledgement') || !String(lic.license).includes('operated by Caltech under contract with NASA') || !String(lic.license).includes('no blanket')) throw new Error('exoplanet-archive-ps license name');
  if (!String(lic.institution).includes('California Institute of Technology') || !String(lic.institution).includes('National Aeronautics and Space Administration')) throw new Error('exoplanet-archive-ps institution');
  const urls = ['https://exoplanetarchive.ipac.caltech.edu/', 'https://exoplanetarchive.ipac.caltech.edu/docs/about.html', 'https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('exoplanet-archive-ps license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('exoplanet-archive-ps license accepted/price');
  return lic as ExoplanetArchivePsLicenseCheck;
}
