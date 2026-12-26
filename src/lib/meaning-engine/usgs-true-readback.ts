// USGS 真读回读核（CMD252·liudi-real-s3i-1225）：eventid detail 真抓逐条对目录卡。
export interface UsgsReadbackEntry { id: string; url: string; title: string; place: string; catalogPlace: string;
  placeMatch: boolean; magMatch: boolean; timeMatch: boolean; statusMatch: boolean; netMatch: boolean;
  coordMatch: boolean; sources: string | null; readbackHttpStatus: 200; readbackBytes: number; readbackSha256: string; }
export interface UsgsTrueReadback { source: 'usgs-earthquake'; kind: 'usgs-true-readback'; cmd: 'CMD20261225252';
  catalogSha256: string; readbackAt: string; method: string; entries: UsgsReadbackEntry[];
  checkedCount: number; placeMatchCount: number; trueReadback: 'done'; sendJudge: 'pending';
  baweiVerdict: 'pending'; accepted: false; price: null; }
export function validateUsgsTrueReadback(d: UsgsTrueReadback): boolean {
  if (d.source !== 'usgs-earthquake' || d.trueReadback !== 'done' || d.sendJudge !== 'pending') return false;
  if (d.checkedCount !== 3 || d.entries.length !== 3 || d.placeMatchCount !== 3) return false;
  return d.entries.every(e => e.placeMatch && e.magMatch && e.timeMatch && e.statusMatch && e.netMatch
    && e.coordMatch && e.readbackHttpStatus === 200 && /^[0-9a-f]{64}$/.test(e.readbackSha256)
    && e.url.includes(`eventid=${e.id}`));
}
