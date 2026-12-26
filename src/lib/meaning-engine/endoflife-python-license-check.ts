// endoflife.date Python 生命周期许可/机构核查校验
// (CMD254·liudi-real-s1m55-1225)
// 许可 checked-restricted：官方仓库 LICENSE 为 MIT
// (Copyright 2020 endoflife.date contributors)，授
// 软件与关联文档 use/copy/modify/merge/publish/
// distribute/sublicense/sell，须保留版权与许可
// 声明；API 文档页未明示托管 API 生命周期数据
// blanket 商用再分发许可，MIT 软件/文档授权不
// 假设覆盖全部托管 API 数据商用。
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人。机构 endoflife.date contributors。
export interface EndoflifePythonLicenseCheck { source: 'endoflife-python'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEndoflifePythonLicenseCheck(catalogSha256: string, lic: any): EndoflifePythonLicenseCheck {
  if (!lic || lic.source !== 'endoflife-python' || lic.verdict !== 'checked-restricted') throw new Error('endoflife-python license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('endoflife-python license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('endoflife-python license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('MIT') || !String(lic.license).includes('no blanket commercial')) throw new Error('endoflife-python license name');
  if (!String(lic.institution).includes('endoflife.date contributors')) throw new Error('endoflife-python institution');
  const urls = ['https://endoflife.date/docs/api', 'https://raw.githubusercontent.com/endoflife-date/endoflife.date/master/LICENSE', 'https://raw.githubusercontent.com/endoflife-date/endoflife.date/master/README.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('endoflife-python license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('endoflife-python license accepted/price');
  return lic as EndoflifePythonLicenseCheck;
}
