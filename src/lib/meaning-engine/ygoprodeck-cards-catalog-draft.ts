// 意义引擎第二百一十二门 YGOPRODeck 卡牌目录
// 草案核(CMD254·liudi-real-s6k88-1225)
// 侦察真抓:YGOPRODeck API(无 key)
// cardinfo.php?num=3&offset=0
// meta.total_rows=14752 为接口给的卡牌总数口径,
// num=3 是查询量,样本前三非全部明细。
// Yu-Gi-Oh 卡牌目录域,与既有 scryfall-cards-search、
// pokeapi-pokemon、digimon 等不同源,
// 已查实盘 206 件草案避重,
// 避重复门 96/138/139/143/145/172;
// 候选 openbrewerydb 返回 403 未绕行。
// 样本只收 id/name/type,
// 不收 desc/card_images/card_prices 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface YgoprodeckCardsEntry {
  id: number;
  name: string;
  type: string;
}
export interface YgoprodeckCardsCatalogDraft {
  source: 'ygoprodeck-cards'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: YgoprodeckCardsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const YGOPRODECK_CARDS_ENDPOINT = 'https://db.ygoprodeck.com/api/v7/cardinfo.php?num=3&offset=0';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseYgoprodeckCards(payload: unknown, limit = 3): { total: number | null; entries: YgoprodeckCardsEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const meta = root?.meta as Record<string, unknown> | undefined;
  const data = root?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('ygoprodeck-cards entries empty');
  const entries: YgoprodeckCardsEntry[] = [];
  for (const item of data) {
    const r = item as Record<string, unknown>;
    if (typeof r?.id !== 'number') throw new Error('ygoprodeck-cards field invalid');
    if (typeof r?.name !== 'string' || !r.name) throw new Error('ygoprodeck-cards field invalid');
    if (typeof r?.type !== 'string' || !r.type) throw new Error('ygoprodeck-cards field invalid');
    if (entries.length < limit) entries.push({ id: r.id, name: r.name, type: r.type });
    else break;
  }
  if (entries.length === 0) throw new Error('ygoprodeck-cards entries empty');
  return { total: typeof meta?.total_rows === 'number' ? meta.total_rows : null, entries };
}
export function verifyYgoprodeckCardsCatalogDraft(d: YgoprodeckCardsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ygoprodeck-cards') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== YGOPRODECK_CARDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 14752) errors.push('totalResults');
  if (!d.totalResultsScope.includes('meta.total_rows')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.type) errors.push(`field:${e.id}`);
    if ('desc' in e || 'card_images' in e || 'card_prices' in e) errors.push(`extra-detail:${e.id}`);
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
