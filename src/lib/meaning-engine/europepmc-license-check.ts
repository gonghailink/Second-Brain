// 意义引擎 EuropePMC 逐篇许可核（CMD252·liudi-real-s3e-1225）
// 官方 EXT_ID core 真抓字段为据:isOpenAccess/license/pmcid/inEPMC/inPMC。
// isOpenAccess=N 且无 license = 未开放许可,我方商用/再分发 false,不冒充可商用。
export type EuropePmcLicenseClass = 'not-open-access' | 'open-access-licensed' | 'pending';
export interface EuropePmcLicenseEntry {
  id: string; pmid: string | null; pmcid: string | null; doi: string | null;
  isOpenAccess: string; inEPMC: string; inPMC: string;
  license: string | null; licenseClass: EuropePmcLicenseClass;
  commercialUse: boolean; redistribution: boolean; attributionRequired: boolean;
  authorCount: number; affiliationPresent: boolean; affiliation: string | null;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
}
export function classifyEuropePmcLicense(
  isOpenAccess: string, license: string | null,
): Pick<EuropePmcLicenseEntry, 'licenseClass' | 'commercialUse' | 'redistribution' | 'attributionRequired'> {
  if (isOpenAccess === 'N' && !license) {
    return { licenseClass: 'not-open-access', commercialUse: false, redistribution: false, attributionRequired: false };
  }
  if (isOpenAccess === 'Y' && license && /cc[ -]?by/i.test(license)) {
    return { licenseClass: 'open-access-licensed', commercialUse: true, redistribution: true, attributionRequired: true };
  }
  return { licenseClass: 'pending', commercialUse: false, redistribution: false, attributionRequired: false };
}
export function parseEuropePmcCoreLicense(jsonText: string): Omit<EuropePmcLicenseEntry, 'evidenceUrl' | 'httpStatus' | 'bytes' | 'sha256'> {
  let root: any;
  try { root = JSON.parse(jsonText); } catch { throw new Error('europepmc license json invalid'); }
  const r = root?.resultList?.result?.[0];
  if (!r || typeof r !== 'object') throw new Error('europepmc license result empty');
  if (!r.id || !/^\d+$/.test(String(r.id))) throw new Error('europepmc license id invalid');
  const license = typeof r.license === 'string' && r.license.trim() ? r.license.trim() : null;
  const authors = Array.isArray(r.authorList?.author) ? r.authorList.author : [];
  return {
    id: String(r.id), pmid: r.pmid ?? null, pmcid: r.pmcid ?? null, doi: r.doi ?? null,
    isOpenAccess: String(r.isOpenAccess ?? ''), inEPMC: String(r.inEPMC ?? ''), inPMC: String(r.inPMC ?? ''),
    license, ...classifyEuropePmcLicense(String(r.isOpenAccess ?? ''), license),
    authorCount: authors.length,
    affiliationPresent: typeof r.affiliation === 'string' && r.affiliation.trim() !== '',
    affiliation: typeof r.affiliation === 'string' ? r.affiliation : null,
  };
}
export function buildEuropePmcLicenseEntry(
  jsonText: string, meta: { evidenceUrl: string; httpStatus: number; bytes: number; sha256: string },
): EuropePmcLicenseEntry {
  if (meta.httpStatus !== 200) throw new Error('europepmc license http not 200');
  if (meta.bytes !== new TextEncoder().encode(jsonText).length) throw new Error('europepmc license bytes mismatch');
  if (!/^[0-9a-f]{64}$/.test(meta.sha256)) throw new Error('europepmc license sha256 invalid');
  return { ...parseEuropePmcCoreLicense(jsonText), ...meta };
}
export function summarizeEuropePmcLicenseCheck(entries: EuropePmcLicenseEntry[]) {
  return {
    total: entries.length,
    openAccess: entries.filter(e => e.licenseClass === 'open-access-licensed').length,
    notOpenAccess: entries.filter(e => e.licenseClass === 'not-open-access').length,
    pending: entries.filter(e => e.licenseClass === 'pending').length,
    commercialAll: entries.length > 0 && entries.every(e => e.commercialUse),
    verdict: entries.some(e => e.licenseClass === 'pending') ? 'pending' as const : 'checked' as const,
  };
}
export function validateEuropePmcLicenseDoc(doc: any, catalogSha256: string): void {
  if (doc?.kind !== 'europepmc-license-check' || doc?.source !== 'europepmc') throw new Error('europepmc license doc kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('europepmc license catalog sha mismatch');
  if (!Array.isArray(doc.entries) || doc.entries.length !== 3) throw new Error('europepmc license entries invalid');
  const s = summarizeEuropePmcLicenseCheck(doc.entries);
  for (const k of Object.keys(s) as (keyof typeof s)[]) {
    if (s[k] !== doc.summary?.[k]) throw new Error('europepmc license summary mismatch');
  }
  if (doc.accepted !== false || doc.price !== null) throw new Error('europepmc license accepted/price invalid');
}
