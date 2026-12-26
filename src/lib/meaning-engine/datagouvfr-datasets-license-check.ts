// data.gouv.fr 法国开放数据目录许可/机构核查校验（CMD254·liudi-real-s1m26-1225）
// 许可 checked-restricted：官方 Licences 页明示复用许可按数据集
// 适用（Licence Ouverte 2.0 etalab-2.0、ODbL-1.0 等，CRPA
// D.323-2-1 清单），首页页脚明示站点内容 sauf indication
// contraire 依 Open Licence 2.0；样本三数据集 license 均为
// notspecified，未见数据集目录元数据 blanket 商用再分发许可。
// 故不假设 blanket 商用：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。
// 机构 data.gouv.fr 为 Direction Interministérielle du
// Numérique (DINUM) 产品（官方首页页脚实读）。
export interface DataGouvFrDatasetsLicenseCheck { source: 'datagouvfr-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDataGouvFrDatasetsLicenseCheck(catalogSha256: string, lic: any): DataGouvFrDatasetsLicenseCheck {
  if (!lic || lic.source !== 'datagouvfr-datasets' || lic.verdict !== 'checked-restricted') throw new Error('datagouvfr-datasets license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('datagouvfr-datasets license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('datagouvfr-datasets license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Licence Ouverte 2.0') || !String(lic.license).includes('notspecified') || !String(lic.license).includes('no blanket')) throw new Error('datagouvfr-datasets license name');
  if (!String(lic.institution).includes('DINUM') || !String(lic.institution).includes('data.gouv.fr')) throw new Error('datagouvfr-datasets institution');
  const urls = ['https://www.data.gouv.fr/pages/legal/licences', 'https://www.data.gouv.fr/fr/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('datagouvfr-datasets license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('datagouvfr-datasets license accepted/price');
  return lic as DataGouvFrDatasetsLicenseCheck;
}
