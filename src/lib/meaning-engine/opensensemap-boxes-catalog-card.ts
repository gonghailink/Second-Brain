// 意义引擎第一百八十一门 openSenseMap 传感站正式目录卡
// (CMD254·liudi-real-s2m41-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查返回 3 站(limit=3 口径)，样本前三
// 非全部明细；样本只收 id/name/model/exposure，
// 不收经纬度/图片/描述/链接明细；许可 unchecked、
// 商用不假设。
import {
  verifyOpensensemapBoxesCatalogDraft,
  type OpensensemapBoxesCatalogDraft,
} from './opensensemap-boxes-catalog-draft';
export type OpensensemapBoxesCatalogCard = Omit<OpensensemapBoxesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['682b3a8f7f7c2000081caa66', '5b87f5237c51910019b969f9', 'm989tkgxivgrl98aypkco6fu'];
export function validateOpensensemapBoxesCatalogCard(v: unknown): OpensensemapBoxesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('opensensemap-boxes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('opensensemap-boxes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpensensemapBoxesCatalogDraft;
  const r = verifyOpensensemapBoxesCatalogDraft(draft);
  if (!r.ok) throw new Error(`opensensemap-boxes card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('opensensemap-boxes totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('opensensemap-boxes entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['latitude', 'longitude', 'image', 'description', 'link', 'sensors']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`opensensemap-boxes entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('opensensemap-boxes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpensensemapBoxesCatalogDraft };
