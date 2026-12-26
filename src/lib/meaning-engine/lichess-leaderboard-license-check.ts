// Lichess 子弹棋排行榜许可/机构核查校验（CMD254·liudi-real-s1m22-1225）
// 许可 checked-restricted：官方开源仓 COPYING 明示 lila 软件为
// GNU AGPL v3 or later（软件许可，非数据许可）；官方 open database
// 页明示数据库导出（对局等）为 Creative Commons CC0、可商用再
// 分发。本样本为排行榜 API 元数据（用户名/评级/称号），未见
// blanket 再分发许可授予；官方 terms 页直抓 HTTP403 挑战页未绕。
// 故不假设 blanket 商用：commercialAll=false 商用停报掌舵人，
// attributionRequired=true。
// 机构 Lichess (lichess.org)，free online chess game server
// （官方开源仓 README 实读）。
export interface LichessLeaderboardLicenseCheck { source: 'lichess-leaderboard'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateLichessLeaderboardLicenseCheck(catalogSha256: string, lic: any): LichessLeaderboardLicenseCheck {
  if (!lic || lic.source !== 'lichess-leaderboard' || lic.verdict !== 'checked-restricted') throw new Error('lichess-leaderboard license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('lichess-leaderboard license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('lichess-leaderboard license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('AGPL') || !String(lic.license).includes('CC0') || !String(lic.license).includes('no blanket')) throw new Error('lichess-leaderboard license name');
  if (!String(lic.institution).includes('Lichess') || !String(lic.institution).includes('free online chess')) throw new Error('lichess-leaderboard institution');
  const urls = ['https://raw.githubusercontent.com/lichess-org/lila/master/COPYING.md', 'https://database.lichess.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('lichess-leaderboard license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('lichess-leaderboard license accepted/price');
  return lic as LichessLeaderboardLicenseCheck;
}
