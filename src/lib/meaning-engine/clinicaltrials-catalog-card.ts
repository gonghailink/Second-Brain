// 意义引擎第十二门 ClinicalTrials.gov 正式目录卡（CMD254·liudi-real-s2r-1225）
// 草案证据（twelfth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=617293 为
// countTotal=true 全库登记总数（口径已明标），非样本数；许可未核，商用不假设。
import {
  verifyClinicalTrialsCatalogDraft,
  type ClinicalTrialsCatalogDraft,
} from './clinicaltrials-catalog-draft';
export type ClinicalTrialsCatalogCard = Omit<ClinicalTrialsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateClinicalTrialsCatalogCard(v: unknown): ClinicalTrialsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('clinicaltrials card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('clinicaltrials card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/NCT唯一/状态期别枚举/日期降序/totalResults口径），仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ClinicalTrialsCatalogDraft;
  const r = verifyClinicalTrialsCatalogDraft(draft);
  if (!r.ok) throw new Error(`clinicaltrials card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：三条身份齐（标题/主办机构/状态），总登记数远大于样本不缩水冒充，
  // 抓取时刻合法。
  for (const e of draft.entries) {
    if (!e.briefTitle || !e.leadSponsor || !e.overallStatus) {
      throw new Error('clinicaltrials entry identity incomplete');
    }
  }
  if (draft.totalResults <= draft.sampleCount) {
    throw new Error('clinicaltrials totalResults shrunk');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('clinicaltrials fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ClinicalTrialsCatalogDraft };
