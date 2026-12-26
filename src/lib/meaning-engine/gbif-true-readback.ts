// 意义引擎第八门 GBIF 真读回读核（CMD254·liudi-real-s2o-1225）
// 逐条 occurrence/{key} 真抓对目录卡全字段对账;不冒充送判已送达/真链闭环。
export interface GbifReadbackEntry {
  id: string; scientificName: string; species: string; kingdom: string;
  country: string; eventDate: string; datasetKey: string; license: string;
  institutionCode: string | null; match: boolean;
  readbackHttpStatus: number; readbackBytes: number; readbackSha256: string;
}
export interface GbifTrueReadback {
  source: 'gbif-occurrence'; kind: 'gbif-true-readback'; cmd: 'CMD20261225254';
  catalogSha256: string; readbackAt: string; method: 'per-occurrence-key-true-fetch';
  endpointTemplate: string; entries: GbifReadbackEntry[];
  checkedCount: number; matchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
export function validateGbifTrueReadback(doc: GbifTrueReadback, catalogSha256: string): boolean {
  if (doc.source !== 'gbif-occurrence' || doc.kind !== 'gbif-true-readback') return false;
  if (doc.catalogSha256 !== catalogSha256) return false;
  if (doc.endpointTemplate !== 'https://api.gbif.org/v1/occurrence/{key}') return false;
  if (doc.sendJudge !== 'pending' || doc.baweiVerdict !== 'pending') return false;
  if (doc.accepted !== false || doc.price !== null) return false;
  if (doc.checkedCount !== doc.entries.length || doc.entries.length !== 3) return false;
  if (doc.matchCount !== doc.entries.filter((e) => e.match).length) return false;
  if (new Set(doc.entries.map((e) => e.id)).size !== 3) return false;
  const done = doc.entries.every((e) => e.match && e.readbackHttpStatus === 200
    && /^[0-9a-f]{64}$/.test(e.readbackSha256) && e.readbackBytes > 0
    && /^\d+$/.test(e.id) && /^[0-9a-f-]{36}$/.test(e.datasetKey)
    && e.license.startsWith('http'));
  return doc.trueReadback === (done ? 'done' : 'pending');
}
