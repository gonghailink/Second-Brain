// 意义引擎第二百零九门 MeSH 描述符目录正式目录卡
// (CMD254·liudi-real-s6k85-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段，totalResults=null 不垫数，
// limit=3 为查询量，样本前三非全部明细；
// 样本只收 resource/label，不收树号/范围注明细；许可 unchecked、商用不假设。
import {
  verifyMeshDescriptorCatalogDraft,
  type MeshDescriptorCatalogDraft,
} from './mesh-descriptor-catalog-draft';
export type MeshDescriptorCatalogCard = Omit<MeshDescriptorCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [
  'http://id.nlm.nih.gov/mesh/D048909',
  'http://id.nlm.nih.gov/mesh/D003919',
  'http://id.nlm.nih.gov/mesh/D018500',
];
export function validateMeshDescriptorCatalogCard(v: unknown): MeshDescriptorCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('mesh-descriptor card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('mesh-descriptor card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MeshDescriptorCatalogDraft;
  const r = verifyMeshDescriptorCatalogDraft(draft);
  if (!r.ok) throw new Error(`mesh-descriptor card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('mesh-descriptor totalResults must stay null (interface gives no total field, limit=3 is query caliber)');
  }
  const keys = draft.entries.map((e) => e.resource);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('mesh-descriptor entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('treeNumber' in rec || 'scopeNote' in rec) {
      throw new Error('mesh-descriptor entry must not carry treeNumber/scopeNote detail field');
    }
    if (!e.resource || !e.label) {
      throw new Error('mesh-descriptor entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('mesh-descriptor fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MeshDescriptorCatalogDraft };
