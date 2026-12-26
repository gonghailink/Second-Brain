// 意义引擎第一百七十三门 NASA 系外行星档案 ps 表
// 草案核(CMD254·liudi-real-s1m29-1225)
// 侦察真抓:NASA Exoplanet Archive 官方 TAP 服务(无 key),
// exoplanetarchive.ipac.caltech.edu/TAP/sync,ADQL
// select top 3 pl_name,hostname,disc_year from ps;
// 接口未给总数字段,totalResults=null 不垫数,样本前三
// 非全部明细。系外行星域,与既有 CelesTrak 空间站/
// Launch Library 发射/NASA Images/JPL CAD 小行星不同源,
// 已查实盘 167 件草案避重,避重复门 96/138/139/143/145/172。
// 候选 Semantic Scholar 429、OpenAlex 429、Art Institute
// 403、Binance 451、OpenBreweryDB 403、Census 缺 key、
// Le Systeme Solaire 401、SpaceX 522,均未绕。
// 样本只收 plName/hostname/discYear,不收轨道/质量/半径等
// 明细列;许可未核、商用不假设,送判/八维/真读恒 pending。
export interface ExoplanetArchivePsEntry {
  plName: string; hostname: string; discYear: number;
}
export interface ExoplanetArchivePsCatalogDraft {
  source: 'exoplanet-archive-ps'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: ExoplanetArchivePsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EXOPLANET_ARCHIVE_PS_ENDPOINT = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+top+3+pl_name,hostname,disc_year+from+ps&format=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseExoplanetArchivePs(jsonText: string, limit = 3): { total: number | null; entries: ExoplanetArchivePsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('exoplanet-archive-ps json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('exoplanet-archive-ps root invalid');
  const entries: ExoplanetArchivePsEntry[] = [];
  for (const item of root) {
    if (!item || typeof item !== 'object') throw new Error('exoplanet-archive-ps entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.pl_name !== 'string' || !e.pl_name
      || typeof e.hostname !== 'string' || !e.hostname
      || typeof e.disc_year !== 'number' || !Number.isInteger(e.disc_year)) {
      throw new Error('exoplanet-archive-ps field invalid');
    }
    if (entries.length < limit) {
      entries.push({ plName: e.pl_name, hostname: e.hostname, discYear: e.disc_year });
    }
  }
  return { total: null, entries };
}
export function verifyExoplanetArchivePsCatalogDraft(d: ExoplanetArchivePsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'exoplanet-archive-ps') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EXOPLANET_ARCHIVE_PS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('ps')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.plName));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.plName || !e.hostname || !Number.isInteger(e.discYear)) errors.push(`field:${e.plName}`);
    if ('pl_orbper' in e || 'pl_bmasse' in e || 'pl_rade' in e || 'sy_dist' in e) errors.push(`extra-detail:${e.plName}`);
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
