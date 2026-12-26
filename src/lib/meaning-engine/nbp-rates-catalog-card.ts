// 意义引擎第二百零七门 NBP 汇率表 A 正式目录卡
// (CMD254·liudi-real-s1m74-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段，totalResults=null 不垫数，
// rates 数组长 32 为抓取口径，样本前三非全部明细；
// 样本只收 code/currency，不收 mid 明细；许可 unchecked、商用不假设。
import {
  verifyNbpRatesCatalogDraft,
  type NbpRatesCatalogDraft,
} from './nbp-rates-catalog-draft';
export type NbpRatesCatalogCard = Omit<NbpRatesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['THB', 'USD', 'AUD'];
export function validateNbpRatesCatalogCard(v: unknown): NbpRatesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nbp-rates card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nbp-rates card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NbpRatesCatalogDraft;
  const r = verifyNbpRatesCatalogDraft(draft);
  if (!r.ok) throw new Error(`nbp-rates card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('nbp-rates totalResults must stay null (interface gives no total field, rates length 32 is fetch caliber)');
  }
  const keys = draft.entries.map((e) => e.code);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('nbp-rates entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('mid' in rec) {
      throw new Error('nbp-rates entry must not carry mid detail field');
    }
    if (!e.code || !e.currency) {
      throw new Error('nbp-rates entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nbp-rates fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NbpRatesCatalogDraft };
