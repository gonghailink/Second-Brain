// 意义引擎第八十八门 Hugging Face 模型检索正式目录卡（CMD254·liudi-real-s6e4-1225）
// 草案证据（eightyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应未给 X-Total-Count
// 总数头，totalResults=null 诚实不垫数；search=climate 按 downloads 降序
// 查询口径，样本为第一页三条，非全部模型明细；样本只收
// id/downloads/likes/pipelineTag，不收 tags/_id/createdAt；
// 许可未核（逐模型 license 不作一揽子商用假设），商用不假设。
import {
  verifyHuggingFaceModelsCatalogDraft,
  type HuggingFaceModelsCatalogDraft,
} from './huggingface-models-catalog-draft';
export type HuggingFaceCatalogCard = Omit<HuggingFaceModelsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
export function validateHuggingFaceCatalogCard(v: unknown): HuggingFaceCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('huggingface-models card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('huggingface-models card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HuggingFaceModelsCatalogDraft;
  const r = verifyHuggingFaceModelsCatalogDraft(draft);
  if (!r.ok) throw new Error(`huggingface-models card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'search=climate&limit=3&sort=downloads&direction=-1') {
    throw new Error('huggingface-models query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('huggingface-models totalResults must be null (no total header, not padded)');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.id)
      || !Number.isInteger(e.downloads) || e.downloads < 0
      || !Number.isInteger(e.likes) || e.likes < 0
      || !e.pipelineTag
      || 'tags' in e || '_id' in e || 'createdAt' in e) {
      throw new Error('huggingface-models entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('huggingface-models fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HuggingFaceModelsCatalogDraft };
