// 意义引擎第五十三门 ORCID 研究者识别码 expanded-search 正式目录卡（CMD254·liudi-real-s6bk-1225）
// 草案证据（fiftythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=55584 为
// num-found、affiliation-org-name="University of Oxford" 查询口径，样本为
// 前三条，非全部 ORCID 记录；样本不收邮箱；许可未核，商用不假设。
import {
  verifyOrcidCatalogDraft,
  type OrcidCatalogDraft,
} from './orcid-expanded-search-catalog-draft';
export type OrcidCatalogCard = Omit<OrcidCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ORCID_TOTAL = 55584;
export function validateOrcidCatalogCard(v: unknown): OrcidCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('orcid card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('orcid card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OrcidCatalogDraft;
  const r = verifyOrcidCatalogDraft(draft);
  if (!r.ok) throw new Error(`orcid card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'expanded-search q=affiliation-org-name:"University of Oxford" rows=3 start=0') {
    throw new Error('orcid query scope mismatch');
  }
  if (draft.totalResults !== ORCID_TOTAL) {
    throw new Error('orcid totalResults must be 55584');
  }
  for (const e of draft.entries) {
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(e.orcidId) || !e.givenNames
      || !e.familyNames || !Array.isArray(e.institutionNames)
      || e.institutionNames.length === 0
      || e.institutionNames.some((x) => !x)
      || 'email' in e) {
      throw new Error('orcid entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('orcid fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OrcidCatalogDraft };
