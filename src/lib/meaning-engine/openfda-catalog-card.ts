// 意义引擎第十三门 openFDA 正式目录卡（CMD254·liudi-real-s3s-1225）
// 草案证据（thirteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=18237 为
// meta.results.total 该端点召回记录总数（口径已明标），非样本数；
// 许可未核（meta 带 license/terms 链接待核），商用不假设；企业地址字段不入卡。
import {
  verifyOpenFdaCatalogDraft,
  type OpenFdaCatalogDraft,
} from './openfda-catalog-draft';
export type OpenFdaCatalogCard = Omit<OpenFdaCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenFdaCatalogCard(v: unknown): OpenFdaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openfda card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openfda card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/recallNumber唯一/分级状态类型枚举/日期降序/
  // totalResults口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenFdaCatalogDraft;
  const r = verifyOpenFdaCatalogDraft(draft);
  if (!r.ok) throw new Error(`openfda card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（召回号/召回企业/召回原因），总数远大于样本
  // 不缩水冒充，抓取时刻合法。
  for (const e of draft.entries) {
    if (!e.recallNumber || !e.recallingFirm || !e.reasonForRecall) {
      throw new Error('openfda entry identity incomplete');
    }
  }
  if (draft.totalResults <= draft.sampleCount) {
    throw new Error('openfda totalResults shrunk');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openfda fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenFdaCatalogDraft };
