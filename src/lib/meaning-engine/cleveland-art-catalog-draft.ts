// 意义引擎第二十八门 Cleveland Museum of Art 目录草案核（CMD254·liudi-real-s3ai-1225）
// 侦察真抓:openaccess-api.clevelandart.org 官方(Cleveland Museum of Art Open Access,无 key),
// /api/artworks/?limit=3&has_image=1;总数 info.total=41906,口径为 has_image=1
// 查询范围,非全部馆藏。博物馆艺术品域,与前二十七门不同域。
// 备选 Art Institute of Chicago api.artic.edu 真抓 403 Cloudflare 挑战页,诚实弃用不绕。
// 样本 share_license_status=CC0 仅源内字段,许可未核,商用不假设;
// 只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface ClevelandArtEntry {
  id: number; accessionNumber: string; title: string; creator: string;
  creationDate: string; department: string; shareLicenseStatus: string;
}
export interface ClevelandArtCatalogDraft {
  source: 'cleveland-museum-of-art'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ClevelandArtEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CLEVELAND_ART_ENDPOINT =
  'https://openaccess-api.clevelandart.org/api/artworks/?limit=3&has_image=1&fields=id,accession_number,title,creators,creation_date,department,share_license_status';
export const CLEVELAND_ART_TOTAL = 41906;
const SHA256_RE = /^[0-9a-f]{64}$/;
const ACCESSION_RE = /^\d{4}\.\d+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cleveland-art ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`cleveland-art ${w} invalid`);
  return v;
}
export function parseClevelandArt(jsonText: string, limit = 3): { total: number; entries: ClevelandArtEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cleveland-art json invalid'); }
  const r = rec(root, 'root');
  const total = rec(r.info, 'info').total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('cleveland-art total invalid');
  const data = r.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('cleveland-art data missing');
  const seen = new Set<number>(); const entries: ClevelandArtEntry[] = [];
  for (const raw of data.slice(0, limit)) {
    const p = rec(raw, 'data[]');
    const id = p.id;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw new Error('cleveland-art id invalid');
    if (seen.has(id)) throw new Error(`cleveland-art entry duplicate: ${id}`);
    seen.add(id);
    const accessionNumber = str(p.accession_number, 'accession_number');
    if (!ACCESSION_RE.test(accessionNumber)) throw new Error('cleveland-art accession invalid');
    const creators = p.creators;
    if (!Array.isArray(creators) || creators.length === 0) throw new Error('cleveland-art creators missing');
    entries.push({
      id, accessionNumber,
      title: str(p.title, 'title'),
      creator: str(rec(creators[0], 'creators[0]').name, 'creator name'),
      creationDate: str(p.creation_date, 'creation_date'),
      department: str(p.department, 'department'),
      shareLicenseStatus: str(p.share_license_status, 'share_license_status'),
    });
  }
  return { total, entries };
}
export function verifyClevelandArtCatalogDraft(d: ClevelandArtCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cleveland-museum-of-art') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CLEVELAND_ART_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== CLEVELAND_ART_TOTAL) errors.push('totalResults');
  if (!d.totalResultsScope.includes('has_image')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!ACCESSION_RE.test(e.accessionNumber)) errors.push(`accession:${e.id}`);
    if (!e.title || !e.creator || !e.creationDate || !e.department) errors.push(`fields:${e.id}`);
    if (!e.shareLicenseStatus) errors.push(`license-field:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
