// Node.js 发布目录许可/机构核查校验（CMD254·liudi-real-s3k14-1225）
// 许可 checked-restricted：官方 LICENSE 为 MIT 式许可（Node.js 软件本身
// 含 sell 权限、须保留版权声明，捆绑依赖逐件自有许可），但未给
// dist/index.json 发布目录元数据 blanket 商用再分发许可
// → commercialAll=false、attributionRequired=true，商用停报掌舵人。
// 机构 Node.js（OpenJS Foundation 项目，官方 about 页第二证据）。
export interface NodejsDistLicenseCheck { source: 'nodejs-dist'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNodejsDistLicenseCheck(catalogSha256: string, lic: any): NodejsDistLicenseCheck {
  if (!lic || lic.source !== 'nodejs-dist' || lic.verdict !== 'checked-restricted') throw new Error('nodejs-dist license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nodejs-dist license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('nodejs-dist license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MIT')) throw new Error('nodejs-dist license name');
  if (!String(lic.institution).includes('Node.js') || !String(lic.institution).includes('OpenJS Foundation')) throw new Error('nodejs-dist institution');
  const urls = ['https://raw.githubusercontent.com/nodejs/node/main/LICENSE', 'https://nodejs.org/en/about'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nodejs-dist license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nodejs-dist license accepted/price');
  return lic as NodejsDistLicenseCheck;
}
