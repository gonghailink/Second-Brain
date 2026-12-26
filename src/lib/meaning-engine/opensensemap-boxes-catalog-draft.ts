// 意义引擎第一百八十一门 openSenseMap 传感站
// 草案核(CMD254·liudi-real-s2m40-1225)
// 侦察真抓:openSenseMap 官方 API(无 key),
// boxes?limit=3;接口未给总数字段
// totalResults=null 不垫数,本次实查返回
// 3 站(limit 口径),样本前三非全部明细。
// 公民环境传感站域,与既有 carbon-intensity/
// HKO/JMA/data.gov.sg 等不同源,已查实盘
// 175 件草案避重,避重复门
// 96/138/139/143/145/172。
// 候选 OpenAlex 429 节流、Jikan 超时、
// Art Institute 空回复、TheSportsDB 403、
// ConceptNet 502、Open Brewery 403,
// 均未绕;KEGG/OSRM 200 留候选未取。
// 样本只收 id/name/model/exposure,不收
// 经纬度/图片/描述/链接明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。
export interface OpensensemapBoxesEntry {
  id: string; name: string; model: string; exposure: string;
}
export interface OpensensemapBoxesCatalogDraft {
  source: 'opensensemap-boxes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: OpensensemapBoxesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENSENSEMAP_BOXES_ENDPOINT = 'https://api.opensensemap.org/boxes';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseOpensensemapBoxes(jsonText: string, limit = 3): { total: number | null; entries: OpensensemapBoxesEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('opensensemap-boxes json invalid'); }
  if (!Array.isArray(root)) {
    throw new Error('opensensemap-boxes data invalid');
  }
  const entries: OpensensemapBoxesEntry[] = [];
  for (const item of root) {
    if (!item || typeof item !== 'object') throw new Error('opensensemap-boxes entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || e.id.length === 0
      || typeof e.name !== 'string' || e.name.length === 0
      || typeof e.model !== 'string' || e.model.length === 0
      || typeof e.exposure !== 'string' || e.exposure.length === 0) {
      throw new Error('opensensemap-boxes field invalid');
    }
    if (entries.length < limit) {
      entries.push({ id: e.id, name: e.name, model: e.model, exposure: e.exposure });
    }
  }
  if (entries.length === 0) throw new Error('opensensemap-boxes entries empty');
  return { total: null, entries };
}
export function verifyOpensensemapBoxesCatalogDraft(d: OpensensemapBoxesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'opensensemap-boxes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENSENSEMAP_BOXES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.model || !e.exposure) errors.push(`field:${e.id}`);
    if ('latitude' in e || 'longitude' in e) errors.push(`extra-detail:${e.id}`);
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
