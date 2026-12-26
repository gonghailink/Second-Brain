// 意义引擎第二百一十一门 Art Institute of Chicago 藏品目录
// 草案核(CMD254·liudi-real-s2m79-1225)
// 侦察真抓:Art Institute of Chicago API(无 key)
// artworks?limit=3&fields=id,title,artist_title
// pagination.total=133668 为接口给的藏品总数口径,
// limit=3 是查询量,样本前三非全部明细。
// 博物馆藏品目录域,与既有 cleveland-art、
// metmuseum-collection-search、met-departments、
// vam-objects 等不同源,
// 已查实盘 204 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 id/title/artistTitle,
// 不收 description/image 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface ArticArtworksEntry {
  id: number;
  title: string;
  artistTitle: string;
}
export interface ArticArtworksCatalogDraft {
  source: 'artic-artworks'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: ArticArtworksEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ARTIC_ARTWORKS_ENDPOINT = 'https://api.artic.edu/api/v1/artworks?limit=3&fields=id,title,artist_title';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseArticArtworks(payload: unknown, limit = 3): { total: number | null; entries: ArticArtworksEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const pagination = root?.pagination as Record<string, unknown> | undefined;
  const data = root?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('artic-artworks entries empty');
  const entries: ArticArtworksEntry[] = [];
  for (const item of data) {
    const r = item as Record<string, unknown>;
    if (typeof r?.id !== 'number') throw new Error('artic-artworks field invalid');
    if (typeof r?.title !== 'string' || !r.title) throw new Error('artic-artworks field invalid');
    if (typeof r?.artist_title !== 'string' || !r.artist_title) throw new Error('artic-artworks field invalid');
    if (entries.length < limit) entries.push({ id: r.id, title: r.title, artistTitle: r.artist_title });
    else break;
  }
  if (entries.length === 0) throw new Error('artic-artworks entries empty');
  return { total: typeof pagination?.total === 'number' ? pagination.total : null, entries };
}
export function verifyArticArtworksCatalogDraft(d: ArticArtworksCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'artic-artworks') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ARTIC_ARTWORKS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 133668) errors.push('totalResults');
  if (!d.totalResultsScope.includes('pagination.total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (typeof e.id !== 'number' || !e.title || !e.artistTitle) errors.push(`field:${e.id}`);
    if ('description' in e || 'image_id' in e) errors.push(`extra-detail:${e.id}`);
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
