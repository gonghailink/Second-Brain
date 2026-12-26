// 意义引擎 WorldBank 许可核（CMD252·liudi-real-s1h-1225）
// 官方 Data Catalog 许可页真抓:数据集默认 CC-BY 4.0(含商用,须署名+标改动);
// 但 country 目录数据集逐项标签未核,commercialAll 恒 false,不冒充无条件可商用。
export interface WorldBankLicenseDoc {
  source: 'worldbank'; kind: 'worldbank-license-check'; cmd: 'CMD20261225252';
  catalogSha256: string; checkedAt: string;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
  defaultLicense: 'CC-BY-4.0'; commercialUseDefault: true; attributionRequired: true;
  indicateChangesRequired: true; datasetSpecificLabel: 'pending';
  commercialAll: false; verdict: 'checked-default-dataset-label-pending';
  accepted: false; price: null;
}
export function classifyWorldBankLicensePage(htmlText: string): {
  defaultLicense: 'CC-BY-4.0'; commercialUseDefault: true; attributionRequired: true;
} {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/Creative Commons Attribution 4\.0 International license \(CC-BY 4\.0\)/i.test(t)) {
    throw new Error('worldbank license default CC-BY 4.0 not found');
  }
  if (!/including commercial use/i.test(t)) throw new Error('worldbank license commercial clause not found');
  if (!/appropriate credit \(attribution\)/i.test(t)) throw new Error('worldbank license attribution clause not found');
  return { defaultLicense: 'CC-BY-4.0', commercialUseDefault: true, attributionRequired: true };
}
export function buildWorldBankLicenseDoc(
  htmlText: string,
  meta: { catalogSha256: string; checkedAt: string; evidenceUrl: string; httpStatus: number; bytes: number; sha256: string },
): WorldBankLicenseDoc {
  if (meta.httpStatus !== 200) throw new Error('worldbank license http not 200');
  if (meta.bytes !== new TextEncoder().encode(htmlText).length) throw new Error('worldbank license bytes mismatch');
  if (!/^[0-9a-f]{64}$/.test(meta.sha256) || !/^[0-9a-f]{64}$/.test(meta.catalogSha256)) {
    throw new Error('worldbank license sha256 invalid');
  }
  if (meta.evidenceUrl !== 'https://datacatalog.worldbank.org/public-licenses') {
    throw new Error('worldbank license evidenceUrl invalid');
  }
  const c = classifyWorldBankLicensePage(htmlText);
  return {
    source: 'worldbank', kind: 'worldbank-license-check', cmd: 'CMD20261225252',
    catalogSha256: meta.catalogSha256, checkedAt: meta.checkedAt,
    evidenceUrl: meta.evidenceUrl, httpStatus: meta.httpStatus, bytes: meta.bytes, sha256: meta.sha256,
    ...c, indicateChangesRequired: true, datasetSpecificLabel: 'pending',
    commercialAll: false, verdict: 'checked-default-dataset-label-pending',
    accepted: false, price: null,
  };
}
export function validateWorldBankLicenseDoc(doc: WorldBankLicenseDoc, catalogSha256: string): void {
  if (doc.kind !== 'worldbank-license-check' || doc.source !== 'worldbank') throw new Error('worldbank license kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('worldbank license catalog sha mismatch');
  if (doc.defaultLicense !== 'CC-BY-4.0' || doc.commercialUseDefault !== true || doc.attributionRequired !== true) {
    throw new Error('worldbank license default invalid');
  }
  if (doc.datasetSpecificLabel !== 'pending' || doc.commercialAll !== false) {
    throw new Error('worldbank license must not claim commercialAll before dataset label checked');
  }
  if (doc.accepted !== false || doc.price !== null) throw new Error('worldbank license accepted/price invalid');
}
