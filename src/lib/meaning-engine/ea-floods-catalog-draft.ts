// 意义引擎第三十九门 EA 洪水预警目录草案核（CMD254·liudi-real-s1at-1225）
// 侦察真抓:environment.data.gov.uk 官方(Environment Agency,无 key),/flood-monitoring/id/floods?_limit=3;
// _limit=3 截断、响应不回预警总数,totalResults=null 不垫数。英国洪水预警运营域,
// 与前三十八门(至 UK Parliament 议员/TfL 伦敦地铁)不同域。
// 只做真样本解析+草案卡校验,许可未核(meta licence 字段仅源内)、商用不假设,送判/八维/真读恒 pending。
export interface EaFloodEntry {
  floodAreaID: string; description: string; eaAreaName: string;
  isTidal: boolean; severity: string; severityLevel: number; timeRaised: string;
}
export interface EaFloodsCatalogDraft {
  source: 'ea-floods'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: EaFloodEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EA_FLOODS_ENDPOINT = 'https://environment.data.gov.uk/flood-monitoring/id/floods?_limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9]+$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ea-floods ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseEaFloods(jsonText: string, limit = 3): { total: null; entries: EaFloodEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ea-floods json invalid'); }
  const o = rec(root, 'root');
  const meta = rec(o.meta, 'meta');
  if (meta.publisher !== 'Environment Agency') throw new Error('ea-floods publisher invalid');
  if (!Array.isArray(o.items) || o.items.length === 0) throw new Error('ea-floods items missing');
  const seen = new Set<string>(); const entries: EaFloodEntry[] = [];
  for (const raw of o.items) {
    const it = rec(raw, 'items[]');
    if (typeof it.floodAreaID !== 'string' || !ID_RE.test(it.floodAreaID)) throw new Error('ea-floods floodAreaID invalid');
    if (seen.has(it.floodAreaID)) throw new Error(`ea-floods entry duplicate: ${it.floodAreaID}`);
    seen.add(it.floodAreaID);
    for (const k of ['description', 'eaAreaName', 'severity'] as const) {
      if (typeof it[k] !== 'string' || (it[k] as string).length === 0) throw new Error(`ea-floods ${k} missing`);
    }
    if (typeof it.isTidal !== 'boolean') throw new Error('ea-floods isTidal invalid');
    if (typeof it.severityLevel !== 'number' || !Number.isInteger(it.severityLevel) || it.severityLevel < 1 || it.severityLevel > 4) throw new Error('ea-floods severityLevel invalid');
    if (typeof it.timeRaised !== 'string' || !TIME_RE.test(it.timeRaised)) throw new Error('ea-floods timeRaised invalid');
    if (entries.length < limit) entries.push({
      floodAreaID: it.floodAreaID, description: it.description as string,
      eaAreaName: it.eaAreaName as string, isTidal: it.isTidal,
      severity: it.severity as string, severityLevel: it.severityLevel,
      timeRaised: it.timeRaised,
    });
  }
  return { total: null, entries };
}
export function verifyEaFloodsCatalogDraft(d: EaFloodsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ea-floods') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EA_FLOODS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('_limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.floodAreaID));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.floodAreaID)) errors.push(`id:${e.floodAreaID}`);
    if (!e.description || !e.eaAreaName || !e.severity || typeof e.isTidal !== 'boolean') errors.push(`fields:${e.floodAreaID}`);
    if (!Number.isInteger(e.severityLevel) || e.severityLevel < 1 || e.severityLevel > 4) errors.push(`severityLevel:${e.floodAreaID}`);
    if (!TIME_RE.test(e.timeRaised)) errors.push(`timeRaised:${e.floodAreaID}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
