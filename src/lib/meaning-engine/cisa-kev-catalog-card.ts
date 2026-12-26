// 意义引擎第六十八门 CISA 已知被利用漏洞目录正式目录卡（CMD254·liudi-real-s6c4-1225）
// 草案证据（sixtyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1867 为 count 字段
// 全 KEV 目录口径，样本为前三条，非全部条目明细；样本只收 cveID/
// vendorProject/product/dateAdded/dueDate/knownRansomwareCampaignUse/cwes，
// 不收 vulnerabilityName/shortDescription/requiredAction/notes；
// 许可未核，商用不假设。
import {
  verifyCisaKevCatalogDraft,
  type CisaKevCatalogDraft,
} from './cisa-kev-catalog-draft';
export type CisaKevCatalogCard = Omit<CisaKevCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CISA_KEV_TOTAL = 1867;
export function validateCisaKevCatalogCard(v: unknown): CisaKevCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('cisa-kev card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('cisa-kev card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CisaKevCatalogDraft;
  const r = verifyCisaKevCatalogDraft(draft);
  if (!r.ok) throw new Error(`cisa-kev card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'known_exploited_vulnerabilities.json') {
    throw new Error('cisa-kev query scope mismatch');
  }
  if (draft.totalResults !== CISA_KEV_TOTAL) {
    throw new Error('cisa-kev totalResults must be 1867');
  }
  if (draft.catalogVersion !== '2026.12.23') {
    throw new Error('cisa-kev catalogVersion mismatch');
  }
  for (const e of draft.entries) {
    if (!/^CVE-\d{4}-\d{4,}$/.test(e.cveID)
      || !e.vendorProject
      || !e.product
      || !/^\d{4}-\d{2}-\d{2}$/.test(e.dateAdded)
      || !/^\d{4}-\d{2}-\d{2}$/.test(e.dueDate)
      || !e.knownRansomwareCampaignUse
      || !Array.isArray(e.cwes)
      || e.cwes.some((x) => !/^CWE-\d+$/.test(x))
      || 'vulnerabilityName' in e
      || 'shortDescription' in e
      || 'requiredAction' in e
      || 'notes' in e) {
      throw new Error('cisa-kev entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('cisa-kev fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CisaKevCatalogDraft };
