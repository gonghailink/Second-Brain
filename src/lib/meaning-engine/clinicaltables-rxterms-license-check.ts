// NLM Clinical Tables RxTerms 药名搜索许可/机构核查校验
// （CMD254·liudi-real-s3k26-1225）
// 许可 checked-restricted：官方 CTSS FAQ 明示服务向公众开放、
// 免费、无需注册，NLM/LHNCBC/NIH 名称不得未经书面许可用于
// 背书或推广衍生产品，引用致谢受欢迎，部分数据集有自有
// 条款；官方 RxTerms 页明示 RxTerms 免费使用、源自 RxNorm
// 非专有内容。未见 CTSS API 元数据 blanket 商用再分发许可
// 明示，故不假设 blanket 商用：commercialAll=false 商用停报
// 掌舵人，attributionRequired=true。
// 机构 U.S. National Library of Medicine (NLM) Clinical Table
// Search Service；RxTerms 由 Lister Hill National Center for
// Biomedical Communications, NLM 开发维护（官方页实读）。
export interface ClinicalTablesRxTermsLicenseCheck { source: 'clinicaltables-rxterms'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateClinicalTablesRxTermsLicenseCheck(catalogSha256: string, lic: any): ClinicalTablesRxTermsLicenseCheck {
  if (!lic || lic.source !== 'clinicaltables-rxterms' || lic.verdict !== 'checked-restricted') throw new Error('clinicaltables-rxterms license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('clinicaltables-rxterms license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('clinicaltables-rxterms license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('free of charge') || !String(lic.license).includes('endorse') || !String(lic.license).includes('no blanket')) throw new Error('clinicaltables-rxterms license name');
  if (!String(lic.institution).includes('National Library of Medicine') || !String(lic.institution).includes('Lister Hill')) throw new Error('clinicaltables-rxterms institution');
  const urls = ['https://clinicaltables.nlm.nih.gov/faq.html', 'https://lhncbc.nlm.nih.gov/MOR/RxTerms/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('clinicaltables-rxterms license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('clinicaltables-rxterms license accepted/price');
  return lic as ClinicalTablesRxTermsLicenseCheck;
}
