// 意义引擎第一百二十三门 PeeringDB 互联网络目录草案核
// (CMD254·liudi-real-s3h9-1225)
// 侦察真抓:PeeringDB API(无 key),/api/net?limit=3 网络清单;
// 接口未给总数(meta 空),totalResults=null 诚实不垫数,
// 样本为返回前三条,非全部网络明细已明标。
// 互联网对等互联网络目录域,与 RIPEstat 已宣告前缀、
// GitHub 仓库、Docker Hub 仓库不同域。样本只收 id/name/asn/
// infoType/prefixes4/prefixes6/policyGeneral/status,
// 不收 website/social_media/looking_glass 等外链明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Launch Library 2 HTTP429 限流未选不绕、
// PoetryDB HTTP200 未选(诗歌作者域硬度低),均未绕。
export interface PeeringdbNetwork {
  id: number; name: string; asn: number; infoType: string;
  prefixes4: number; prefixes6: number; policyGeneral: string;
  status: string;
}
export interface PeeringdbNetworksCatalogDraft {
  source: 'peeringdb-networks'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: PeeringdbNetwork[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PEERINGDB_NETWORKS_ENDPOINT = 'https://www.peeringdb.com/api/net?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`peeringdb-networks ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`peeringdb-networks ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`peeringdb-networks ${w} invalid`);
  return v;
}
export function parsePeeringdbNetworks(jsonText: string, limit = 3): { total: null; entries: PeeringdbNetwork[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('peeringdb-networks json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('peeringdb-networks data missing');
  const entries: PeeringdbNetwork[] = [];
  for (const raw of r.data) {
    const e = rec(raw, 'network');
    const id = e.id;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw new Error('peeringdb-networks id invalid');
    const asn = e.asn;
    if (typeof asn !== 'number' || !Number.isInteger(asn) || asn <= 0) throw new Error('peeringdb-networks asn invalid');
    if (entries.length < limit) entries.push({
      id, name: str(e.name, 'name'), asn,
      infoType: str(e.info_type, 'info_type'),
      prefixes4: num(e.info_prefixes4, 'info_prefixes4'),
      prefixes6: num(e.info_prefixes6, 'info_prefixes6'),
      policyGeneral: str(e.policy_general, 'policy_general'),
      status: str(e.status, 'status'),
    });
  }
  return { total: null, entries };
}
export function verifyPeeringdbNetworksCatalogDraft(d: PeeringdbNetworksCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'peeringdb-networks') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PEERINGDB_NETWORKS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('PeeringDB')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.asn) || e.asn <= 0) errors.push(`asn:${e.id}`);
    if (!e.name || !e.infoType || !e.policyGeneral || !e.status) errors.push(`fields:${e.id}`);
    if (!(e.prefixes4 >= 0) || !(e.prefixes6 >= 0)) errors.push(`prefixes:${e.id}`);
    if ('website' in e || 'social_media' in e || 'looking_glass' in e) errors.push(`extra-links:${e.id}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
