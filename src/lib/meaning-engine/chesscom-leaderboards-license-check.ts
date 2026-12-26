// Chess.com 排行榜许可/机构核查校验（CMD254·liudi-real-s2j2-1225）
// 许可 checked-restricted：User Agreement 明示账号仅供
// 个人非商用；未经明示许可或事先书面同意，Services/Content
// 不得使用/复制/再现/分发/出售/许可或以其他方式利用；
// 不得为任何商业目的再现/复制/出售/转售/利用。
// 无一揽子商用再分发声明、未明示署名要求。
// 故 commercialAll=false、attributionRequired=false，
// 商用停报掌舵人。机构：Chess.com, LLC (chess.com)。
export interface ChesscomLeaderboardsLicenseCheck { source: 'chesscom-leaderboards'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateChesscomLeaderboardsLicenseCheck(catalogSha256: string, lic: any): ChesscomLeaderboardsLicenseCheck {
  if (!lic || lic.source !== 'chesscom-leaderboards' || lic.verdict !== 'checked-restricted') throw new Error('chesscom-leaderboards license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('chesscom-leaderboards license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('chesscom-leaderboards license commercial/attribution');
  if (!String(lic.license).includes('User Agreement') || !String(lic.license).includes('no blanket commercial redistribution') || !String(lic.license).includes('not unconditional')) throw new Error('chesscom-leaderboards license name');
  if (!String(lic.institution).includes('Chess.com')) throw new Error('chesscom-leaderboards institution');
  const urls = ['https://www.chess.com/news/view/published-data-api', 'https://www.chess.com/legal/user-agreement'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('chesscom-leaderboards license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('chesscom-leaderboards license accepted/price');
  return lic as ChesscomLeaderboardsLicenseCheck;
}
