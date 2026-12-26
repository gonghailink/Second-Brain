// 意义引擎 arXiv 逐篇许可核（CMD251）：官方 OAI-PMH arXivRaw <license> 为据。
// arXiv 开放 API Atom 样本无 license 元素；页面图标只作交叉，不作唯一据。
// nonexclusive-distrib 只授权 arXiv 分发，不授权我方商用/再分发；CC BY 4.0 须署名。
export type LicenseClass = 'cc-by-4.0' | 'arxiv-nonexclusive-1.0' | 'pending';
export interface ArxivLicenseEntry {
  id: string; licenseUri: string | null; licenseClass: LicenseClass;
  commercialUse: boolean; redistribution: boolean; attributionRequired: boolean;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
}
export function parseOaiRawLicense(xml: string): string | null {
  return xml.match(/<license>([^<]+)<\/license>/)?.[1]?.trim() ?? null;
}
export function classifyArxivLicense(uri: string | null): Pick<ArxivLicenseEntry,'licenseClass'|'commercialUse'|'redistribution'|'attributionRequired'> {
  if (uri === 'http://creativecommons.org/licenses/by/4.0/' || uri === 'https://creativecommons.org/licenses/by/4.0/') {
    return { licenseClass: 'cc-by-4.0', commercialUse: true, redistribution: true, attributionRequired: true };
  }
  if (uri === 'http://arxiv.org/licenses/nonexclusive-distrib/1.0/' || uri === 'https://arxiv.org/licenses/nonexclusive-distrib/1.0/') {
    return { licenseClass: 'arxiv-nonexclusive-1.0', commercialUse: false, redistribution: false, attributionRequired: false };
  }
  return { licenseClass: 'pending', commercialUse: false, redistribution: false, attributionRequired: false };
}
export function buildLicenseEntry(id: string, xml: string, meta: { evidenceUrl: string; httpStatus: number; bytes: number; sha256: string }): ArxivLicenseEntry {
  if (meta.httpStatus !== 200) throw new Error('oai http not 200');
  if (!/^[0-9a-f]{64}$/.test(meta.sha256)) throw new Error('oai sha256 invalid');
  const licenseUri = parseOaiRawLicense(xml);
  return { id, licenseUri, ...classifyArxivLicense(licenseUri), ...meta };
}
export function summarizeLicenseCheck(entries: ArxivLicenseEntry[]) {
  return {
    total: entries.length,
    ccBy: entries.filter(e => e.licenseClass === 'cc-by-4.0').length,
    nonexclusive: entries.filter(e => e.licenseClass === 'arxiv-nonexclusive-1.0').length,
    pending: entries.filter(e => e.licenseClass === 'pending').length,
    commercialAll: entries.length > 0 && entries.every(e => e.commercialUse),
    verdict: entries.some(e => e.licenseClass === 'pending') ? 'pending' as const : 'checked' as const,
  };
}
