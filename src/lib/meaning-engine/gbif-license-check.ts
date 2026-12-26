// 意义引擎第八门 GBIF 许可核（CMD254·liudi-real-s2o-1225）
// 逐条记录许可与 dataset 元数据许可交叉核 3/3 一致:CC BY 4.0(商用可须署名)/
// CC0 1.0(商用可)/CC BY-NC 4.0(非商用)。commercialAll=false 单列,涉商用
// 须逐条过滤 NC 并停报掌舵人;gbif.org/terms 页 403 不作依据,诚实留痕。
export interface GbifLicenseEntry {
  id: string; datasetKey: string; datasetTitle: string;
  recordLicense: string; datasetLicense: string; licenseMatch: boolean;
  licenseName: string; commercialUse: boolean; attributionRequired: boolean;
  datasetHttpStatus: number; datasetBytes: number; datasetSha256: string;
}
export interface GbifLicenseDoc {
  source: 'gbif-occurrence'; kind: 'gbif-license-check'; cmd: 'CMD20261225254';
  catalogSha256: string; checkedAt: string;
  method: 'per-dataset-metadata-license-cross-check';
  entries: GbifLicenseEntry[];
  ccByCount: number; cc0Count: number; ccByNcCount: number;
  commercialCount: number; noncommercialCount: number; commercialAll: false;
  termsPage: { url: string; httpStatus: number; bytes: number; sha256: string; note: string };
  verdict: 'checked-per-record-mixed-cc-by-nc-noncommercial';
  accepted: false; price: null;
}
export function classifyGbifLicense(licenseUrl: string): {
  licenseName: string; commercialUse: boolean; attributionRequired: boolean;
} {
  if (licenseUrl.includes('/licenses/by/4.0/')) return { licenseName: 'CC BY 4.0', commercialUse: true, attributionRequired: true };
  if (licenseUrl.includes('/publicdomain/zero/1.0/')) return { licenseName: 'CC0 1.0', commercialUse: true, attributionRequired: false };
  if (licenseUrl.includes('/licenses/by-nc/4.0/')) return { licenseName: 'CC BY-NC 4.0', commercialUse: false, attributionRequired: true };
  throw new Error(`gbif license unclassified: ${licenseUrl}`);
}
export function validateGbifLicenseDoc(doc: GbifLicenseDoc, catalogSha256: string): void {
  if (doc.kind !== 'gbif-license-check' || doc.source !== 'gbif-occurrence') throw new Error('gbif license kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('gbif license catalog sha mismatch');
  if (doc.entries.length !== 3) throw new Error('gbif license entries invalid');
  for (const e of doc.entries) {
    const c = classifyGbifLicense(e.recordLicense);
    if (!e.licenseMatch || e.recordLicense !== e.datasetLicense) throw new Error('gbif license record/dataset mismatch');
    if (e.licenseName !== c.licenseName || e.commercialUse !== c.commercialUse
      || e.attributionRequired !== c.attributionRequired) throw new Error('gbif license classification invalid');
    if (e.datasetHttpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.datasetSha256) || e.datasetBytes <= 0) {
      throw new Error('gbif license evidence invalid');
    }
  }
  const commercial = doc.entries.filter((e) => e.commercialUse).length;
  if (doc.commercialCount !== commercial || doc.noncommercialCount !== 3 - commercial) throw new Error('gbif license counts invalid');
  if (doc.ccByCount !== 1 || doc.cc0Count !== 1 || doc.ccByNcCount !== 1) throw new Error('gbif license mix invalid');
  if (doc.commercialAll !== false) throw new Error('gbif commercialAll must be false (CC BY-NC present)');
  if (doc.verdict !== 'checked-per-record-mixed-cc-by-nc-noncommercial') throw new Error('gbif license verdict invalid');
  if (doc.accepted !== false || doc.price !== null) throw new Error('gbif license accepted/price invalid');
}
