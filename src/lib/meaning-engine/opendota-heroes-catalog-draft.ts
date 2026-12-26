// 意义引擎第一百零八门 OpenDota 英雄名录目录草案核
// (CMD254·liudi-real-s6g9-1225)
// 侦察真抓:OpenDota heroes API(无 key),全英雄名录数组;
// totalResults 128 为返回数组长度口径,样本为清单前三条,
// 非全部英雄明细。电竞游戏英雄域,与 SWAPI 星舰、PokéAPI、
// MLB、Jolpica F1、OpenLigaDB 不同域。
// 样本只收 id/name/localizedName/primaryAttr/attackType/legs,
// 不收 roles;许可未核、商用不假设,送判/八维/真读恒 pending,
// 不绕、不取钥匙。
// 候选留痕:Rick and Morty character 探针 HTTP200 未选、
// Datamuse words 探针 HTTP200 未选,均未绕。
export interface OpendotaHeroEntry {
  id: number; name: string; localizedName: string; primaryAttr: string;
  attackType: string; legs: number;
}
export interface OpendotaHeroesCatalogDraft {
  source: 'opendota-heroes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpendotaHeroEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENDOTA_HEROES_ENDPOINT = 'https://api.opendota.com/api/heroes';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`opendota-heroes ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseOpendotaHeroes(jsonText: string, limit = 3): { total: number; entries: OpendotaHeroEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('opendota-heroes json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('opendota-heroes list missing');
  const entries: OpendotaHeroEntry[] = [];
  for (const raw of root) {
    const s = rec(raw, 'hero');
    if (!Number.isInteger(s.id) || (s.id as number) <= 0) throw new Error('opendota-heroes id invalid');
    for (const k of ['name', 'localized_name', 'primary_attr', 'attack_type'] as const) {
      if (typeof s[k] !== 'string' || (s[k] as string).length === 0) throw new Error(`opendota-heroes ${k} invalid`);
    }
    if (!Number.isInteger(s.legs) || (s.legs as number) < 0) throw new Error('opendota-heroes legs invalid');
    if (entries.length < limit) entries.push({
      id: s.id as number, name: s.name as string,
      localizedName: s.localized_name as string, primaryAttr: s.primary_attr as string,
      attackType: s.attack_type as string, legs: s.legs as number,
    });
  }
  return { total: root.length, entries };
}
export function verifyOpendotaHeroesCatalogDraft(d: OpendotaHeroesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'opendota-heroes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENDOTA_HEROES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('OpenDota heroes')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.localizedName) errors.push(`localizedName:${e.id}`);
    if (!e.primaryAttr) errors.push(`primaryAttr:${e.id}`);
    if (!e.attackType) errors.push(`attackType:${e.id}`);
    if (!Number.isInteger(e.legs) || e.legs < 0) errors.push(`legs:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
