// 意义引擎第九门 PubChem 正式目录卡（CMD254·liudi-real-s3n-1225）
// 草案证据（ninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=null：该
// property 查询不返回全库总数，不冒充。许可未核，商用不假设。
import {
  verifyPubchemCatalogDraft, PUBCHEM_ENDPOINT,
  type PubchemCatalogDraft,
} from './pubchem-catalog-draft';
export type PubchemCatalogCard = Omit<PubchemCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validatePubchemCatalogCard(v: unknown): PubchemCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('pubchem card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('pubchem card status invalid');
  }
  if (c.cmd !== 'CMD20261225254') throw new Error('pubchem card cmd invalid');
  // 借草案校验全字段（source/door/endpoint钉死/http200/sha/route/三pending/
  // accepted=false/price=null/条目唯一/分子式/分子量/totalResults=null），
  // 仅 status 换回草案值。
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PubchemCatalogDraft;
  const r = verifyPubchemCatalogDraft(draft);
  if (!r.ok) throw new Error(`pubchem card invalid: ${r.errors.join(',')}`);
  // 正式卡加钉：endpoint 内 CID 序与条目 CID 序逐一对版、样本三化合物
  // 身份齐（Aspirin/Caffeine/D-Glucose）、fetchedAt 为合法时间戳。
  if (draft.endpoint !== PUBCHEM_ENDPOINT) throw new Error('pubchem endpoint mismatch');
  const endpointCids = draft.endpoint
    .split('/compound/cid/')[1].split('/')[0].split(',').map(Number);
  const entryCids = draft.entries.map((e) => e.cid);
  if (JSON.stringify(endpointCids) !== JSON.stringify(entryCids)) {
    throw new Error('pubchem cid order mismatch');
  }
  const titles = draft.entries.map((e) => e.title);
  for (const t of ['Aspirin', 'Caffeine', 'D-Glucose']) {
    if (!titles.includes(t)) throw new Error(`pubchem title missing: ${t}`);
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('pubchem fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PubchemCatalogDraft };
