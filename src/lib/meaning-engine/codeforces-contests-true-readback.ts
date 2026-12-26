// Codeforces Contests 真读回读校验（CMD254·liudi-real-s6i5-1225）
// 官方端点复抓 HTTP200 416283B totalResults=2185 未漂移；
// 复抓 sha 与目录卡不同仅因 relativeTimeSeconds 逐秒漂移
// （目录卡样本已排除该字段），如实记录不冒充全等；
// 前三条 id/name/type/phase/durationSeconds/startTimeSeconds
// 与目录卡 match 3/3；样本不收 frozen。
import type { CodeforcesContestsCatalogCard } from './codeforces-contests-catalog-card';
export interface CodeforcesContestsReadbackEntry { id: number; name: string; type: string; phase: string; durationSeconds: number; startTimeSeconds: number; relativeTimeSeconds: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface CodeforcesContestsTrueReadback { source: 'codeforces-contests'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; note: string; trueReadback: 'done'; entries: CodeforcesContestsReadbackEntry[]; accepted: false; price: null; }
export function validateCodeforcesContestsTrueReadback(card: CodeforcesContestsCatalogCard, rb: any): CodeforcesContestsTrueReadback {
  if (!rb || rb.source !== 'codeforces-contests' || rb.trueReadback !== 'done') throw new Error('codeforces-contests readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('codeforces-contests readback catalog sha mismatch');
  if (!/^[0-9a-f]{64}$/.test(rb.refetchSha256) || rb.refetchSha256 === card.sha256) throw new Error('codeforces-contests readback refetch sha must record relativeTimeSeconds drift');
  if (!String(rb.note).includes('relativeTimeSeconds')) throw new Error('codeforces-contests readback drift note');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== card.totalResults || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('codeforces-contests readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.type !== c.type || e.phase !== c.phase || e.durationSeconds !== c.durationSeconds || e.startTimeSeconds !== c.startTimeSeconds || !Number.isInteger(e.relativeTimeSeconds) || e.relativeTimeSeconds >= 0 || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`codeforces-contests readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('codeforces-contests readback accepted/price');
  return rb as CodeforcesContestsTrueReadback;
}
