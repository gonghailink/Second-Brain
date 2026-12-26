// Hugging Face 模型检索许可/机构核查校验（CMD254·liudi-real-s6e5-1225）
// 许可 checked-restricted：模型许可逐模型（model card license
// 标签），样本三条为 license:apache-2.0 / 无 license 标签 /
// license:apache-2.0；Terms of Service 未给模型注册表数据
// 一揽子商用再分发，commercialAll=false、
// attributionRequired=false（无一揽子署名义务声明，逐模型
// 许可条件自循），商用停报掌舵人。机构：Hugging Face, Inc.
// （Delaware corporation，Terms of Service + model-cards
// 文档核）。
export interface HuggingFaceLicenseCheck { source: 'huggingface-models'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHuggingFaceLicenseCheck(catalogSha256: string, lic: any): HuggingFaceLicenseCheck {
  if (!lic || lic.source !== 'huggingface-models' || lic.verdict !== 'checked-restricted') throw new Error('huggingface-models license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('huggingface-models license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('huggingface-models license commercial/attribution');
  if (!String(lic.license).includes('per model') || !String(lic.license).includes('apache-2.0') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('huggingface-models license name');
  if (!String(lic.institution).includes('Hugging Face, Inc.') || !String(lic.institution).includes('Delaware')) throw new Error('huggingface-models institution');
  const urls = ['https://huggingface.co/terms-of-service', 'https://huggingface.co/docs/hub/model-cards'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('huggingface-models license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('huggingface-models license accepted/price');
  return lic as HuggingFaceLicenseCheck;
}
