// 意义引擎第二百零五门 Lorem Picsum 照片目录
// 草案核(CMD254·liudi-real-s1m69-1225)
// 侦察真抓:Lorem Picsum(无 key)
// /v2/list?page=1&limit=3
// limit=3 是查询量非全集总数
// totalResults=null 不垫数,样本三条
// 非全部明细。照片目录域,与既有
// nasa-images、metmuseum-collection-search、
// cleveland-art、vam-objects 等
// 不同源,已查实盘 199 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 id/author/width/height,不收
// url/download_url 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface PicsumEntry {
  id: string; author: string; width: number; height: number;
}
export interface PicsumCatalogDraft {
  source: 'picsum'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: PicsumEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PICSUM_ENDPOINT = 'https://picsum.photos/v2/list?page=1&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parsePicsum(payload: unknown, limit = 3): { total: number | null; entries: PicsumEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('picsum entries empty');
  const entries: PicsumEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || !e.id || typeof e.author !== 'string' || !e.author || typeof e.width !== 'number' || typeof e.height !== 'number') {
      throw new Error('picsum field invalid');
    }
    if (entries.length < limit) entries.push({ id: e.id, author: e.author, width: e.width, height: e.height });
    else break;
  }
  if (entries.length === 0) throw new Error('picsum entries empty');
  return { total: null, entries };
}
export function verifyPicsumCatalogDraft(d: PicsumCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'picsum') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PICSUM_ENDPOINT) errors.push('endpoint');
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
    if (!e.id || !e.author || typeof e.width !== 'number' || typeof e.height !== 'number') errors.push(`field:${e.id}`);
    if ('url' in e || 'download_url' in e) errors.push(`extra-detail:${e.id}`);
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
