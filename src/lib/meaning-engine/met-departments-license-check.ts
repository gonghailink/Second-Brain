// The Met 部门目录许可/机构核查校验（CMD254·liudi-real-s1j6-1225）
// 许可 checked-open：官方 API 文档明示 select Open Access
// datasets 经 API 提供 unrestricted commercial and noncommercial
// use、CC0 弃权。故 commercialAll=true 仅限该 Open Access
// 数据集口径，版权作品图/数据不在内、非无条件；
// attributionRequired=false。metmuseum.org 政策页 HTTP429
// 如实保留未绕过。机构：The Metropolitan Museum of Art。
export interface MetDepartmentsLicenseCheck { source: 'met-departments'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-open'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMetDepartmentsLicenseCheck(catalogSha256: string, lic: any): MetDepartmentsLicenseCheck {
  if (!lic || lic.source !== 'met-departments' || lic.verdict !== 'checked-open') throw new Error('met-departments license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('met-departments license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('met-departments license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Zero') || !String(lic.license).includes('unrestricted commercial and noncommercial use') || !String(lic.license).includes('not unconditional')) throw new Error('met-departments license name');
  if (!String(lic.institution).includes('Metropolitan Museum of Art')) throw new Error('met-departments institution');
  const urls = ['https://metmuseum.github.io/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 1 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('met-departments license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('met-departments license accepted/price');
  return lic as MetDepartmentsLicenseCheck;
}
