// DeFiLlama 链 TVL 许可/机构核查校验（CMD254·liudi-real-s6k54-1225）
// 许可 checked-restricted：Terms of Use（2025-06-24 生效）
// 第7条只给个人非商用可撤销许可，内容与数据集归
// DefiLlama Limited 或其许可方；第8条禁转售数据/访问、
// 未经许可任何形式再发布、未经事先书面同意商用复制
// 抓取利用、移除版权声明。免费 API 限速不等于商用
// 再分发许可；官网首页 HTTP403 未绕。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 DefiLlama Limited（UAE）。
export interface DefillamaChainsLicenseCheck { source: 'defillama-chains'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDefillamaChainsLicenseCheck(catalogSha256: string, lic: any): DefillamaChainsLicenseCheck {
  if (!lic || lic.source !== 'defillama-chains' || lic.verdict !== 'checked-restricted') throw new Error('defillama-chains license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('defillama-chains license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('defillama-chains license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('personal non-commercial') || !String(lic.license).includes('no blanket')) throw new Error('defillama-chains license name');
  if (!String(lic.institution).includes('DefiLlama Limited')) throw new Error('defillama-chains institution');
  const urls = ['https://defillama.com/', 'https://defillama.com/terms', 'https://api-docs.defillama.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('defillama-chains license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('defillama-chains license accepted/price');
  return lic as DefillamaChainsLicenseCheck;
}
