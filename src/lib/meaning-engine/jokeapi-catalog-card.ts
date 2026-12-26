// 意义引擎第二百零三门 JokeAPI 笑话目录正式目录卡
// (CMD254·liudi-real-s6k77-1225)
// 草案证据原样升级 status，三 pending 不变。
// safe-mode amount=3 是查询量非全集总数，totalResults=null 不垫数，
// 样本三条非全部明细；样本只收 category/type/id，不收
// joke/setup/delivery/flags 明细；许可 unchecked、商用不假设。
import {
  verifyJokeapiCatalogDraft,
  type JokeapiCatalogDraft,
} from './jokeapi-catalog-draft';
export type JokeapiCatalogCard = Omit<JokeapiCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [73, 170, 80];
export function validateJokeapiCatalogCard(v: unknown): JokeapiCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('jokeapi card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('jokeapi card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as JokeapiCatalogDraft;
  const r = verifyJokeapiCatalogDraft(draft);
  if (!r.ok) throw new Error(`jokeapi card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('jokeapi totalResults must stay null (amount=3 is query amount, not corpus total)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('jokeapi entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('joke' in rec || 'setup' in rec || 'delivery' in rec || 'flags' in rec) {
      throw new Error('jokeapi entry must not carry joke/setup/delivery/flags detail field');
    }
    if (!e.category || !e.type || typeof e.id !== 'number') {
      throw new Error('jokeapi entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('jokeapi fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { JokeapiCatalogDraft };
