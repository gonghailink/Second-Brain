// EOL 生命百科分类搜索许可/机构核查校验（CMD254·liudi-real-s1m18-1225）
// 许可 checked-restricted：官方 Copyright and Linking Policy
// （爬取副本实读）明示内容由 content providers 提供、单页多数据
// 元素各带不同许可，须逐件核查；多数为 CC-BY/CC-BY-SA/CC-BY-NC/
// CC-BY-NC-SA 之一，含非商用变体；无再利用信息的数据记录无限制、
// 分类页文本摘要 CC-0。本样本 id/title 未带逐件许可标记，且本席
// 直抓官方许可页连接被关/403 未绕，故不假设 blanket 商用再分发：
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 Encyclopedia of Life (EOL)，Smithsonian Institution
// National Museum of Natural History 牵头（官方页爬取副本实读；
// 直抓 naturalhistory.si.edu/research/eol HTTP403 未绕，第二证据
// 仅作机构归属口径，非许可授予）。
export interface EolLicenseCheck { source: 'eol-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateEolLicenseCheck(catalogSha256: string, lic: any): EolLicenseCheck {
  if (!lic || lic.source !== 'eol-search' || lic.verdict !== 'checked-restricted') throw new Error('eol license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('eol license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('eol license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('CC-BY-NC') || !String(lic.license).includes('per-element') || !String(lic.license).includes('no blanket')) throw new Error('eol license name');
  if (!String(lic.institution).includes('Encyclopedia of Life') || !String(lic.institution).includes('Smithsonian') || !String(lic.institution).includes('National Museum of Natural History')) throw new Error('eol institution');
  const urls = ['https://eol.org/docs', 'https://naturalhistory.si.edu/research/eol'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('eol license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('eol license accepted/price');
  return lic as EolLicenseCheck;
}
