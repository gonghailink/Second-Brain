// 意义引擎第四十二门 RIPEstat 公告前缀目录草案核（CMD254·liudi-real-s1ax-1225）
// 侦察真抓:stat.ripe.net 官方(RIPE NCC,无 key),
// /data/announced-prefixes/data.json?resource=AS3333;data.prefixes 共 8 条为
// AS3333 查询口径(低可见度路由已排除),非全部互联网路由/AS。互联网路由/AS 域,
// 与前四十一门(至 Open Library 图书)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface RipestatPrefixEntry {
  prefix: string; timelineStart: string; timelineEnd: string;
}
export interface RipestatCatalogDraft {
  source: 'ripestat-announced-prefixes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: RipestatPrefixEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const RIPESTAT_ENDPOINT = 'https://stat.ripe.net/data/announced-prefixes/data.json?resource=AS3333';
export const RIPESTAT_TOTAL = 8;
const SHA256_RE = /^[0-9a-f]{64}$/;
const PREFIX_RE = /^[0-9a-fA-F:.]+\/\d{1,3}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ripestat ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseRipestatPrefixes(jsonText: string, limit = 3): { total: number; entries: RipestatPrefixEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ripestat json invalid'); }
  const o = rec(root, 'root');
  if (o.status !== 'ok' || o.status_code !== 200) throw new Error('ripestat status invalid');
  if (o.data_call_name !== 'announced-prefixes') throw new Error('ripestat data_call_name invalid');
  const data = rec(o.data, 'data');
  if (data.resource !== '3333') throw new Error('ripestat resource invalid');
  if (!Array.isArray(data.prefixes) || data.prefixes.length === 0) throw new Error('ripestat prefixes missing');
  const seen = new Set<string>(); const entries: RipestatPrefixEntry[] = [];
  for (const raw of data.prefixes) {
    const it = rec(raw, 'prefixes[]');
    if (typeof it.prefix !== 'string' || !PREFIX_RE.test(it.prefix)) throw new Error('ripestat prefix invalid');
    if (seen.has(it.prefix)) throw new Error(`ripestat entry duplicate: ${it.prefix}`);
    seen.add(it.prefix);
    if (!Array.isArray(it.timelines) || it.timelines.length === 0) throw new Error('ripestat timelines missing');
    const tl = rec(it.timelines[0], 'timelines[]');
    if (typeof tl.starttime !== 'string' || !TIME_RE.test(tl.starttime)) throw new Error('ripestat starttime invalid');
    if (typeof tl.endtime !== 'string' || !TIME_RE.test(tl.endtime)) throw new Error('ripestat endtime invalid');
    if (entries.length < limit) entries.push({
      prefix: it.prefix, timelineStart: tl.starttime, timelineEnd: tl.endtime,
    });
  }
  return { total: data.prefixes.length, entries };
}
export function verifyRipestatCatalogDraft(d: RipestatCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ripestat-announced-prefixes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== RIPESTAT_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== RIPESTAT_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('AS3333')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.prefix));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!PREFIX_RE.test(e.prefix)) errors.push(`prefix:${e.prefix}`);
    if (!TIME_RE.test(e.timelineStart) || !TIME_RE.test(e.timelineEnd)) errors.push(`timeline:${e.prefix}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
