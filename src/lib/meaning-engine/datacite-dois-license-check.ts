// DataCite 许可/机构核查校验（CMD254·liudi-real-s6bh-1225）
// 许可 checked：DataCite Data File（全部 DOI 与存入元数据，经 API 提供）
// 按 CC0 1.0 公共领域放弃，commercialAll=true 仅元数据范围；放弃不覆盖
// 链接的底层数据集，其 rights 逐件不同（样本含 cc-by-nc-sa-4.0 非商用），
// 底层数据商用须逐件核、涉商用停报掌舵人。署名 DataCite 为社区规范请求，
// 非许可条件，attributionRequired=false。机构 DataCite e.V.（DOI 注册/
// Metadata Store 运营方；样本 publisher Science Data Bank 为数据集发布方）。
export interface DataCiteLicenseCheck { source: 'datacite-dois'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDataCiteLicenseCheck(catalogSha256: string, lic: any): DataCiteLicenseCheck {
  if (!lic || lic.source !== 'datacite-dois' || lic.verdict !== 'checked') throw new Error('datacite license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('datacite license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('datacite license commercial/attribution');
  if (!String(lic.license).includes('CC0 1.0') || !String(lic.license).includes('does not apply to linked underlying datasets')) throw new Error('datacite license name');
  if (!String(lic.institution).includes('DataCite e.V.')) throw new Error('datacite institution');
  const urls = ['https://support.datacite.org/docs/datacite-data-file-use-policy', 'https://support.datacite.org/docs/harvesting-datacite-doi-metadata'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('datacite license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('datacite license accepted/price');
  return lic as DataCiteLicenseCheck;
}
