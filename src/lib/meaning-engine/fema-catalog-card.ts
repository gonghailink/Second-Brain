// 意义引擎第十门 FEMA 正式目录卡（CMD254·liudi-real-s1q-1225）
// 草案证据（tenth-door-catalog-draft-20261225.json）原样升级 status,
// 三 pending 不变,不冒充送判/八维/真读已通。metadata.count=0 与 3 行不符,
// totalResults=null 不冒充总数;样本为 3 条指定区域行,非灾难总数。
import {
  verifyFemaCatalogDraft,
  type FemaCatalogDraft,
} from './fema-catalog-draft';
export type FemaCatalogCard = Omit<FemaCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateFemaCatalogCard(v: unknown): FemaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('fema card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('fema card status invalid');
  }
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/id唯一/日期降序/totalResults null）,仅 status 换回。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FemaCatalogDraft;
  const r = verifyFemaCatalogDraft(draft);
  if (!r.ok) throw new Error(`fema card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉:声明串与灾号/州一致、指定区域非空、类型 DR/FM/FS 之一。
  for (const e of draft.entries) {
    if (!e.femaDeclarationString.includes(`-${e.disasterNumber}-`)) {
      throw new Error('fema declarationString/number mismatch');
    }
    if (!e.femaDeclarationString.endsWith(`-${e.state}`)) {
      throw new Error('fema declarationString/state mismatch');
    }
    if (!e.designatedArea || !e.declarationTitle || !e.incidentType) {
      throw new Error('fema entry identity incomplete');
    }
    if (!['DR', 'FM', 'FS'].includes(e.declarationType)) {
      throw new Error('fema declarationType invalid');
    }
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FemaCatalogDraft };
