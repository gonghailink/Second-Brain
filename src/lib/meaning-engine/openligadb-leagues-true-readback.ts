// OpenLigaDB 真读回读校验（CMD254·liudi-real-s6g3-1225）
// 清单复抓 125794B、sha 与目录卡全等（1321dc86…5362）、
// totalResults=853 未漂移（返回数组长度、可用联赛清单口径，
// 样本清单前三条非全部联赛明细）；逐 leagueShortcut/season
// 官方 /getmatchdata/{shortcut}/{season} 真抓 3/3 HTTP200，
// leagueId/leagueName/leagueShortcut/leagueSeason 与目录卡
// match 3/3（matchdata 内 leagueSeason 为数值、目录卡为
// 字符串，同值核；sportName 由清单复抓核）；样本不收
// teamIconUrl 等外部图形引用。
import type { OpenligadbLeaguesCatalogCard } from './openligadb-leagues-catalog-card';
export interface OpenligadbLeaguesReadbackEntry { leagueId: number; leagueName: string; leagueShortcut: string; leagueSeason: string; sportName: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpenligadbLeaguesTrueReadback { source: 'openligadb-leagues'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: OpenligadbLeaguesReadbackEntry[]; accepted: false; price: null; }
export function validateOpenligadbLeaguesTrueReadback(card: OpenligadbLeaguesCatalogCard, rb: any): OpenligadbLeaguesTrueReadback {
  if (!rb || rb.source !== 'openligadb-leagues' || rb.trueReadback !== 'done') throw new Error('openligadb-leagues readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('openligadb-leagues readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 853 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openligadb-leagues readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.leagueId !== c.leagueId || e.leagueName !== c.leagueName || e.leagueShortcut !== c.leagueShortcut || e.leagueSeason !== c.leagueSeason || e.sportName !== c.sportName || 'teamIconUrl' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`openligadb-leagues readback entry mismatch ${e.leagueId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('openligadb-leagues readback accepted/price');
  return rb as OpenligadbLeaguesTrueReadback;
}
