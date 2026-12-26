// 意义引擎第二门 Crossref 许可核·Cambridge terms（CMD252·liudi-real-s2g-1225）
// 逐 DOI Crossref 官方 license 字段真抓：3/3 licenseUrl=cambridge.org/core/terms，非 CC。
// Cambridge 条款真抓：内容不得直接/间接牟利利用；TDM 仅非商用+合法访问；
// 明示 opt-out 商用 TDM 权利。商用/再分发 false，不冒充可商用；目录元数据与全文许可分开标。
export type CrossrefLicenseClass = 'cambridge-terms-not-cc' | 'creative-commons' | 'pending';
export interface CrossrefLicenseEntry {
  doi: string; title: string; type: string; publisher: string;
  licenseUrl: string | null; licenseStart: string | null; contentVersion: string | null;
  licenseClass: CrossrefLicenseClass;
  commercialUse: boolean; redistribution: boolean; commercialTdm: boolean;
  nonCommercialTdmLawfulAccess: boolean;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
}
export function classifyCrossrefLicense(licenseUrl: string | null):
  Pick<CrossrefLicenseEntry, 'licenseClass' | 'commercialUse' | 'redistribution' | 'commercialTdm' | 'nonCommercialTdmLawfulAccess'> {
  if (licenseUrl === 'https://www.cambridge.org/core/terms') {
    return { licenseClass: 'cambridge-terms-not-cc', commercialUse: false, redistribution: false, commercialTdm: false, nonCommercialTdmLawfulAccess: true };
  }
  if (licenseUrl && /creativecommons\.org\/licenses\/by\//i.test(licenseUrl)) {
    return { licenseClass: 'creative-commons', commercialUse: true, redistribution: true, commercialTdm: true, nonCommercialTdmLawfulAccess: true };
  }
  return { licenseClass: 'pending', commercialUse: false, redistribution: false, commercialTdm: false, nonCommercialTdmLawfulAccess: false };
}
export function parseCrossrefWorkLicense(jsonText: string):
  Omit<CrossrefLicenseEntry, 'evidenceUrl' | 'httpStatus' | 'bytes' | 'sha256'> {
  let root: any;
  try { root = JSON.parse(jsonText); } catch { throw new Error('crossref license json invalid'); }
  const m = root?.message;
  if (!m || typeof m !== 'object' || !m.DOI) throw new Error('crossref license message empty');
  const lic = Array.isArray(m.license) ? m.license[0] : undefined;
  const licenseUrl = typeof lic?.URL === 'string' ? lic.URL : null;
  return {
    doi: String(m.DOI), title: String(m.title?.[0] ?? ''), type: String(m.type ?? ''),
    publisher: String(m.publisher ?? ''), licenseUrl,
    licenseStart: lic?.start?.['date-time'] ?? null,
    contentVersion: lic?.['content-version'] ?? null,
    ...classifyCrossrefLicense(licenseUrl),
  };
}
export function summarizeCrossrefLicenseCheck(entries: CrossrefLicenseEntry[]) {
  return {
    total: entries.length,
    cambridgeTerms: entries.filter(e => e.licenseClass === 'cambridge-terms-not-cc').length,
    creativeCommons: entries.filter(e => e.licenseClass === 'creative-commons').length,
    pending: entries.filter(e => e.licenseClass === 'pending').length,
    commercialAll: entries.length > 0 && entries.every(e => e.commercialUse),
    commercialAny: entries.some(e => e.commercialUse),
    verdict: entries.some(e => e.licenseClass === 'pending') ? 'pending' as const : 'checked' as const,
  };
}
export function validateCrossrefLicenseDoc(doc: any, catalogSha256: string): void {
  if (doc?.kind !== 'crossref-license-check' || doc?.source !== 'crossref') throw new Error('crossref license doc kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('crossref license catalog sha mismatch');
  if (!Array.isArray(doc.entries) || doc.entries.length !== 3) throw new Error('crossref license entries invalid');
  if (doc.terms?.url !== 'https://www.cambridge.org/core/terms' || doc.terms?.httpStatus !== 200
    || !/^[0-9a-f]{64}$/.test(doc.terms?.sha256 ?? '')) throw new Error('crossref license terms evidence invalid');
  for (const e of doc.entries) {
    const c = classifyCrossrefLicense(e.licenseUrl);
    if (e.licenseClass !== c.licenseClass || e.commercialUse !== c.commercialUse
      || e.redistribution !== c.redistribution || e.commercialTdm !== c.commercialTdm) {
      throw new Error('crossref license classification mismatch');
    }
    if (e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256 ?? '')) throw new Error('crossref license evidence invalid');
  }
  const s = summarizeCrossrefLicenseCheck(doc.entries);
  for (const k of Object.keys(s) as (keyof typeof s)[]) {
    if (s[k] !== doc.summary?.[k]) throw new Error('crossref license summary mismatch');
  }
  if (doc.accepted !== false || doc.price !== null) throw new Error('crossref license accepted/price invalid');
}
