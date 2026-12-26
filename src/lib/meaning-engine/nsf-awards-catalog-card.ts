// 意义引擎第一百六十四门 NSF 科研资助目录正式目录卡
// (CMD254·liudi-real-s6k26-1225)
// 草案证据（hundredsixtyfour-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口 metadata 明示 totalCount=10000，明标
// keyword=quantum 查询口径（疑似封顶值，不冒充 NSF 全集），样本前三条
// 非全部明细；样本只收 id/title/awardeeName/fundsObligatedAmt/
// startDate/expDate，不收 abstractText/piEmail/电话/地址；
// 许可 unchecked、商用不假设。
import {
  verifyNsfAwardsCatalogDraft,
  type NsfAwardsCatalogDraft,
} from './nsf-awards-catalog-draft';
export type NsfAwardsCatalogCard = Omit<NsfAwardsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['2636137', '2633627', '2635497'];
export function validateNsfAwardsCatalogCard(v: unknown): NsfAwardsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nsf-awards card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nsf-awards card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NsfAwardsCatalogDraft;
  const r = verifyNsfAwardsCatalogDraft(draft);
  if (!r.ok) throw new Error(`nsf-awards card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 10000) {
    throw new Error('nsf-awards totalResults must stay 10000 (stated query scope)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('nsf-awards entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['abstractText', 'piEmail', 'awardeePhone', 'awardeeAddress']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nsf-awards entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nsf-awards fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NsfAwardsCatalogDraft };
