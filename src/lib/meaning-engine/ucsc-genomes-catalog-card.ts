// 意义引擎第一百六十三门 UCSC 基因组装配目录正式目录卡
// (CMD254·liudi-real-s2m21-1225)
// 草案证据（hundredsixtythree-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。响应 ucscGenomes 映射共 239 件装配，
// totalResults=239 明标响应映射计数口径，样本前三条非全部明细；
// 样本只收 assembly/organism/scientificName/taxId/active，不收
// nibPath/defaultPos/htmlPath/sourceName/orderKey/description；
// 许可 unchecked、商用不假设。
import {
  verifyUcscGenomesCatalogDraft,
  type UcscGenomesCatalogDraft,
} from './ucsc-genomes-catalog-draft';
export type UcscGenomesCatalogCard = Omit<UcscGenomesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_ASSEMBLIES = ['ailMel1', 'allMis1', 'anoCar1'];
export function validateUcscGenomesCatalogCard(v: unknown): UcscGenomesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ucsc-genomes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ucsc-genomes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UcscGenomesCatalogDraft;
  const r = verifyUcscGenomesCatalogDraft(draft);
  if (!r.ok) throw new Error(`ucsc-genomes card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 239) {
    throw new Error('ucsc-genomes totalResults must stay 239 (counted map-entry scope)');
  }
  const assemblies = draft.entries.map((e) => e.assembly);
  if (JSON.stringify(assemblies) !== JSON.stringify(EXPECTED_ASSEMBLIES)) {
    throw new Error('ucsc-genomes entry assemblies incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['nibPath', 'defaultPos', 'htmlPath', 'sourceName', 'orderKey', 'description']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`ucsc-genomes entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ucsc-genomes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UcscGenomesCatalogDraft };
