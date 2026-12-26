// 意义引擎第二百零二门 Digimon 数码兽目录正式目录卡
// (CMD254·liudi-real-s2m68-1225)
// 草案证据原样升级 status，三 pending 不变。
// 裸数组未给总数字段 totalResults=null 不垫数，本次实查
// 数组长 209(抓取口径)、样本前三非全部明细；样本只收
// name/level，不收 img 明细；许可 unchecked、商用不假设。
import {
  verifyDigimonCatalogDraft,
  type DigimonCatalogDraft,
} from './digimon-catalog-draft';
export type DigimonCatalogCard = Omit<DigimonCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['Koromon', 'Tsunomon', 'Yokomon'];
export function validateDigimonCatalogCard(v: unknown): DigimonCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('digimon card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('digimon card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DigimonCatalogDraft;
  const r = verifyDigimonCatalogDraft(draft);
  if (!r.ok) throw new Error(`digimon card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('digimon totalResults must stay null (bare array, no total field)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('digimon entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('img' in rec) {
      throw new Error('digimon entry must not carry img detail field');
    }
    if (!e.name || !e.level) {
      throw new Error('digimon entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('digimon fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DigimonCatalogDraft };
