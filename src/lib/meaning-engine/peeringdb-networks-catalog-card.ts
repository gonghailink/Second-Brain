// 意义引擎第一百二十三门 PeeringDB 互联网络正式目录卡（CMD254·liudi-real-s3i1-1225）
// 草案证据（hundredtwentythree-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数（meta 空），
// totalResults=null 诚实不垫数，样本为 net?limit=3 返回前三条，非全部
// 网络明细；样本只收 id/name/asn/infoType/prefixes4/prefixes6/
// policyGeneral/status，不收 website/social_media/looking_glass 外链明细；
// 许可 unchecked、商用不假设。
import {
  verifyPeeringdbNetworksCatalogDraft,
  type PeeringdbNetworksCatalogDraft,
} from './peeringdb-networks-catalog-draft';
export type PeeringdbNetworksCatalogCard = Omit<PeeringdbNetworksCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validatePeeringdbNetworksCatalogCard(v: unknown): PeeringdbNetworksCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('peeringdb-networks card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('peeringdb-networks card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as PeeringdbNetworksCatalogDraft;
  const r = verifyPeeringdbNetworksCatalogDraft(draft);
  if (!r.ok) throw new Error(`peeringdb-networks card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'net?limit=3') {
    throw new Error('peeringdb-networks query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('peeringdb-networks totalResults must stay null, not padded');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify([1, 2, 3])) {
    throw new Error('peeringdb-networks entry ids incomplete');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.infoType || !e.policyGeneral || !e.status) {
      throw new Error('peeringdb-networks entry identity incomplete');
    }
    for (const banned of ['website', 'social_media', 'looking_glass']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`peeringdb-networks entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('peeringdb-networks fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { PeeringdbNetworksCatalogDraft };
