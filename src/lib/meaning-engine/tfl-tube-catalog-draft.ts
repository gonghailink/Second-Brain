// 意义引擎第三十八门 TfL 伦敦地铁线路状态目录草案核（CMD254·liudi-real-s2ao-1225）
// 侦察真抓:api.tfl.gov.uk 官方(Transport for London,无 key),/Line/Mode/tube/Status;
// totalResults=11 为 tube 模式线路清单口径,非全部 TfL 交通模式/线路。城市轨道交通运营状态域,
// 与前三十七门(至 npm 软件包注册表/Nominatim 地理编码)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface TflTubeEntry {
  id: string; name: string; modeName: 'tube';
  statusSeverity: number; statusSeverityDescription: string;
}
export interface TflTubeCatalogDraft {
  source: 'tfl-tube-status'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: TflTubeEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const TFL_TUBE_ENDPOINT = 'https://api.tfl.gov.uk/Line/Mode/tube/Status';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z]+(-[a-z]+)*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`tfl ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseTflTube(jsonText: string, limit = 3): { total: number; entries: TflTubeEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('tfl json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('tfl lines missing');
  const seen = new Set<string>(); const entries: TflTubeEntry[] = [];
  for (const raw of root) {
    const o = rec(raw, 'lines[]');
    if (typeof o.id !== 'string' || !ID_RE.test(o.id)) throw new Error('tfl id invalid');
    if (seen.has(o.id)) throw new Error(`tfl entry duplicate: ${o.id}`);
    seen.add(o.id);
    if (typeof o.name !== 'string' || o.name.length === 0) throw new Error('tfl name missing');
    if (o.modeName !== 'tube') throw new Error('tfl modeName not tube');
    if (!Array.isArray(o.lineStatuses) || o.lineStatuses.length === 0) throw new Error('tfl lineStatuses missing');
    const s = rec(o.lineStatuses[0], 'lineStatuses[0]');
    if (typeof s.statusSeverity !== 'number' || !Number.isInteger(s.statusSeverity) || s.statusSeverity < 0 || s.statusSeverity > 20) throw new Error('tfl statusSeverity invalid');
    if (typeof s.statusSeverityDescription !== 'string' || s.statusSeverityDescription.length === 0) throw new Error('tfl statusSeverityDescription missing');
    if (entries.length < limit) entries.push({
      id: o.id, name: o.name, modeName: 'tube',
      statusSeverity: s.statusSeverity, statusSeverityDescription: s.statusSeverityDescription,
    });
  }
  return { total: root.length, entries };
}
export function verifyTflTubeCatalogDraft(d: TflTubeCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'tfl-tube-status') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== TFL_TUBE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('tube')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name || e.modeName !== 'tube' || !e.statusSeverityDescription) errors.push(`fields:${e.id}`);
    if (!Number.isInteger(e.statusSeverity) || e.statusSeverity < 0 || e.statusSeverity > 20) errors.push(`severity:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
