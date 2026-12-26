// mempool.space 矿池 许可/机构核查校验（CMD254·liudi-real-s1m47-1225）
// 许可 checked-restricted：软件 AGPL-3.0-or-later
// （官方 LICENSE，版权 Mempool Holdings S.A. de C.V.），
// 商标/服务标志/logo/商号明示不授权；托管 API 条款页
// 只回 SPA 壳无可读条款，托管数据无 blanket 商用
// 再分发许可。commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构 Mempool Holdings S.A. de C.V.。
export interface MempoolMiningPoolsLicenseCheck { source: 'mempool-mining-pools'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMempoolMiningPoolsLicenseCheck(catalogSha256: string, lic: any): MempoolMiningPoolsLicenseCheck {
  if (!lic || lic.source !== 'mempool-mining-pools' || lic.verdict !== 'checked-restricted') throw new Error('mempool-mining-pools license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('mempool-mining-pools license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('mempool-mining-pools license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('Affero General Public License') || !String(lic.license).includes('no blanket')) throw new Error('mempool-mining-pools license name');
  if (!String(lic.institution).includes('Mempool Holdings')) throw new Error('mempool-mining-pools institution');
  const urls = ['https://mempool.space/terms-of-service', 'https://raw.githubusercontent.com/mempool/mempool/master/LICENSE', 'https://github.com/mempool/mempool'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('mempool-mining-pools license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('mempool-mining-pools license accepted/price');
  return lic as MempoolMiningPoolsLicenseCheck;
}
