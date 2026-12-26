// 意义引擎第一百八十七门 UN Comtrade 贸易预览 正式目录卡
// (CMD254·liudi-real-s2m49-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口 count=3 为本次查询口径 totalResults=3 明标、
// 非 Comtrade 全集，样本三条即本次返回全部；
// 样本只收 reporterCode/period/flowCode/partnerCode/
// cmdCode，不收 primaryValue/fobvalue/qty/netWgt 明细；
// 许可 unchecked、商用不假设。
import {
  verifyUnComtradePreviewCatalogDraft,
  type UnComtradePreviewCatalogDraft,
} from './un-comtrade-preview-catalog-draft';
export type UnComtradePreviewCatalogCard = Omit<UnComtradePreviewCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['156|2022|X|0|TOTAL', '276|2022|X|0|TOTAL', '842|2022|X|0|TOTAL'];
export function validateUnComtradePreviewCatalogCard(v: unknown): UnComtradePreviewCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('un-comtrade-preview card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('un-comtrade-preview card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UnComtradePreviewCatalogDraft;
  const r = verifyUnComtradePreviewCatalogDraft(draft);
  if (!r.ok) throw new Error(`un-comtrade-preview card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 3) {
    throw new Error('un-comtrade-preview totalResults must stay 3 (this query scope, not whole Comtrade)');
  }
  const keys = draft.entries.map((e) => `${e.reporterCode}|${e.period}|${e.flowCode}|${e.partnerCode}|${e.cmdCode}`);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('un-comtrade-preview entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['primaryValue', 'fobvalue', 'qty', 'netWgt']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`un-comtrade-preview entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('un-comtrade-preview fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UnComtradePreviewCatalogDraft };
