// 意义引擎第一百四十三门去重判定 (liudi-real-s1k8-1225)
// 侦察草案 usgs-earthquakes 与第五门 usgs-earthquake 同一官方
// 端点 (USGS FDSN Event query),仅查询参数不同(第143门
// limit=3&orderby=time 无震级下限 vs 第五门 minmagnitude=5)。
// 第五门已有 catalog/send-judge/true-readback/license/bawei/
// true-chain 全套。正式化+送判会成重复核,违反不重复建核
// 纪律,故停正式化,交指挥官裁定合并/改号/换源;侦察席避重
// 漏了第五门如实标注。总数 null(metadata 无 count)不垫数。
import { USGS_ENDPOINT } from './usgs-catalog-card';
import { USGS_EARTHQUAKES_ENDPOINT } from './usgs-earthquakes-catalog-draft';

export interface UsgsEarthquakesDuplicateVerdict {
  source: 'usgs-earthquakes';
  doorNumber: 143;
  duplicateOfDoor: 5;
  duplicateOfSource: 'usgs-earthquake';
  endpoint: string;
  sameEndpoint: boolean;
  draftQuery: 'format=geojson&limit=3&orderby=time';
  totalResults: null;
  totalResultsScope: 'metadata no-count field; limit=3 latest-events query scope';
  formalization: 'blocked-duplicate';
  sendJudge: 'blocked-duplicate';
  delivered: false;
  accepted: false;
  price: null;
  rulingNeeded: 'commander: merge into door5 / renumber / replace source';
}
export const USGS_EARTHQUAKES_DUPLICATE_VERDICT: UsgsEarthquakesDuplicateVerdict = {
  source: 'usgs-earthquakes',
  doorNumber: 143,
  duplicateOfDoor: 5,
  duplicateOfSource: 'usgs-earthquake',
  endpoint: USGS_EARTHQUAKES_ENDPOINT,
  sameEndpoint: USGS_EARTHQUAKES_ENDPOINT === USGS_ENDPOINT,
  draftQuery: 'format=geojson&limit=3&orderby=time',
  totalResults: null,
  totalResultsScope: 'metadata no-count field; limit=3 latest-events query scope',
  formalization: 'blocked-duplicate',
  sendJudge: 'blocked-duplicate',
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door5 / renumber / replace source',
};
export function verifyUsgsEarthquakesDuplicateVerdict(
  v: UsgsEarthquakesDuplicateVerdict,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (v.endpoint !== USGS_ENDPOINT) errors.push('endpoint-not-door5');
  if (v.sameEndpoint !== true) errors.push('sameEndpoint');
  if (v.duplicateOfDoor !== 5 || v.duplicateOfSource !== 'usgs-earthquake') errors.push('duplicateOf');
  if (v.totalResults !== null || !v.totalResultsScope.includes('no-count')) errors.push('totalResultsScope');
  if (v.formalization !== 'blocked-duplicate' || v.sendJudge !== 'blocked-duplicate') errors.push('blocked-state');
  if (v.delivered !== false || v.accepted !== false || v.price !== null) errors.push('delivered/accepted/price');
  return { ok: errors.length === 0, errors };
}
