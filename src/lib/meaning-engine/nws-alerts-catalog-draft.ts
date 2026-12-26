// 意义引擎第十六门 NWS 天气警报目录草案核（CMD254·liudi-real-s1v-1225）
// 侦察真抓:api.weather.gov 官方 API(美国国家气象局 NWS/NOAA,无 key,须带 User-Agent),
// status=actual&severity=Extreme 取活跃警报,features=6(该查询在抓取时刻的命中数,非全量警报总数)。
// 气象警报域,与前十五门不同域。许可未核,商用不假设;只做真样本解析+草案卡校验,
// 不冒充送判/八维/真读,三者恒 pending。
export interface NwsAlertEntry {
  id: string; event: string; severity: string; urgency: string;
  certainty: string; status: string; messageType: string;
  senderName: string; areaDesc: string; effective: string; expires: string;
}
export interface NwsAlertsCatalogDraft {
  source: 'nws-alerts'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NwsAlertEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NWS_ALERTS_ENDPOINT = 'https://api.weather.gov/alerts/active';
const SHA256_RE = /^[0-9a-f]{64}$/;
const SEVERITIES = new Set(['Extreme', 'Severe', 'Moderate', 'Minor', 'Unknown']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nws ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`nws ${w} missing`);
  return v.trim();
}
export function parseNwsAlerts(jsonText: string, limit = 3): { total: number; entries: NwsAlertEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nws json invalid'); }
  const r = rec(root, 'root');
  if (r.type !== 'FeatureCollection') throw new Error('nws type invalid');
  if (!Array.isArray(r.features) || r.features.length === 0) throw new Error('nws features missing');
  const seen = new Set<string>(); const entries: NwsAlertEntry[] = [];
  for (const raw of r.features.slice(0, limit)) {
    const p = rec(rec(raw, 'features[]').properties, 'properties');
    const id = str(p.id, 'id');
    if (!id.startsWith('urn:oid:')) throw new Error('nws id invalid');
    if (seen.has(id)) throw new Error(`nws entry duplicate: ${id}`);
    seen.add(id);
    const severity = str(p.severity, 'severity');
    if (!SEVERITIES.has(severity)) throw new Error('nws severity invalid');
    entries.push({
      id, event: str(p.event, 'event'), severity,
      urgency: str(p.urgency, 'urgency'), certainty: str(p.certainty, 'certainty'),
      status: str(p.status, 'status'), messageType: str(p.messageType, 'messageType'),
      senderName: str(p.senderName, 'senderName'), areaDesc: str(p.areaDesc, 'areaDesc'),
      effective: str(p.effective, 'effective'), expires: str(p.expires, 'expires'),
    });
  }
  return { total: r.features.length, entries };
}
export function verifyNwsAlertsCatalogDraft(d: NwsAlertsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nws-alerts') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NWS_ALERTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('features')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id.startsWith('urn:oid:')) errors.push(`id:${e.id}`);
    if (!e.event || !e.senderName || !e.areaDesc) errors.push(`name:${e.id}`);
    if (!SEVERITIES.has(e.severity)) errors.push(`severity:${e.id}`);
    if (e.status !== 'Actual') errors.push(`status:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
