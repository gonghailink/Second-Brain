// 意义引擎第一百六十门 NASA EONET 自然事件目录正式目录卡
// (CMD254·liudi-real-s6k22-1225)
// 草案证据（hundredsixty-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口未给开放事件总数，totalResults=null
// 不垫数，样本前三条非全部明细；样本只收 id/title/categoryId/
// categoryTitle/sourceId，不收 geometry/坐标/量级/描述/来源网址；
// 许可 unchecked、商用不假设。
import {
  verifyEonetCatalogDraft,
  type EonetCatalogDraft,
} from './eonet-events-catalog-draft';
export type EonetCatalogCard = Omit<EonetCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = ['EONET_27376', 'EONET_27375', 'EONET_27297'];
export function validateEonetCatalogCard(v: unknown): EonetCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('eonet-events card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('eonet-events card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EonetCatalogDraft;
  const r = verifyEonetCatalogDraft(draft);
  if (!r.ok) throw new Error(`eonet-events card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('eonet-events totalResults must stay null (no total given)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('eonet-events entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['geometry', 'coordinates', 'magnitudeValue', 'description', 'url']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`eonet-events entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('eonet-events fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EonetCatalogDraft };
