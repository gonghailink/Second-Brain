// 意义引擎第一百五十三门 SSB 挪威统计局主题目录正式目录卡
// (CMD254·liudi-real-s1m9-1225)
// 草案证据（hundredfiftythree-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口返回主题数组未给总数，totalResults=null
// 不垫数（返回 23 行主题清单口径，非全部统计表），样本前三条非全部
// 明细；样本只收 id/type/text，不收下级表/变量/数值明细；
// 许可 unchecked、商用不假设。
import {
  verifySsbCatalogDraft,
  type SsbCatalogDraft,
} from './ssb-subjects-catalog-draft';
export type SsbCatalogCard = Omit<SsbCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['al', 'bb', 'be'];
export function validateSsbCatalogCard(v: unknown): SsbCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ssb-subjects card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ssb-subjects card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SsbCatalogDraft;
  const r = verifySsbCatalogDraft(draft);
  if (!r.ok) throw new Error(`ssb-subjects card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('ssb-subjects totalResults must stay null (interface gives no total)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('ssb-subjects entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['variables', 'values', 'children']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`ssb-subjects entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ssb-subjects fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SsbCatalogDraft };
