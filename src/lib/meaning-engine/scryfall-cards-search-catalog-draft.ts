// 意义引擎第一百一一门 Scryfall 卡牌检索目录草案核
// (CMD254·liudi-real-s3d6-1225)
// 侦察真抓:Scryfall cards search API(无 key),q=dragon&unique=cards&order=name;
// total_cards 287 为该查询口径,样本为第一页前三条,非全部匹配卡明细。
// 收藏卡牌目录域,与 SWAPI 星舰、PokéAPI、OpenDota 英雄、
// Rick and Morty 角色、Nobel Prize 奖项不同域。
// 样本只收 id/name/set/rarity/typeLine/manaCost,
// 不收 oracle 文本/价格/图片 URI/合法性/画师;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Jikan anime 探针超时无字节、AdviceSlip 检索 HTTP200 无匹配、
// Scryfall q=climate HTTP404 无匹配卡、GitLab projects 检索 HTTP429 限速,均未绕。
export interface ScryfallCardEntry {
  id: string; name: string; set: string; rarity: string; typeLine: string; manaCost: string;
}
export interface ScryfallCardsSearchCatalogDraft {
  source: 'scryfall-cards-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ScryfallCardEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SCRYFALL_CARDS_SEARCH_ENDPOINT = 'https://api.scryfall.com/cards/search?q=dragon&unique=cards&order=name';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`scryfall-cards-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseScryfallCardsSearch(jsonText: string, limit = 3): { total: number; entries: ScryfallCardEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('scryfall-cards-search json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.total_cards) || (r.total_cards as number) <= 0) throw new Error('scryfall-cards-search total_cards invalid');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('scryfall-cards-search data missing');
  const entries: ScryfallCardEntry[] = [];
  for (const raw of r.data) {
    const c = rec(raw, 'card');
    if (typeof c.id !== 'string' || !UUID_RE.test(c.id)) throw new Error('scryfall-cards-search id invalid');
    for (const k of ['name', 'set', 'rarity', 'type_line'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`scryfall-cards-search ${k} invalid`);
    }
    if (typeof c.mana_cost !== 'string') throw new Error('scryfall-cards-search mana_cost invalid');
    if (entries.length < limit) entries.push({
      id: c.id, name: c.name as string, set: c.set as string,
      rarity: c.rarity as string, typeLine: c.type_line as string, manaCost: c.mana_cost,
    });
  }
  return { total: r.total_cards as number, entries };
}
export function verifyScryfallCardsSearchCatalogDraft(d: ScryfallCardsSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'scryfall-cards-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SCRYFALL_CARDS_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Scryfall')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.set) errors.push(`set:${e.id}`);
    if (!e.rarity) errors.push(`rarity:${e.id}`);
    if (!e.typeLine) errors.push(`typeLine:${e.id}`);
    if (typeof e.manaCost !== 'string') errors.push(`manaCost:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
