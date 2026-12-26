// 意义引擎第三十六门 npm Registry 软件包正式目录卡（CMD254·liudi-real-s3ar-1225）
// 草案证据（thirtysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=580852 为
// text=react 查询口径，非全部 npm 包；样本 license 仅源内字段，许可未核，商用不假设；
// 维护者邮箱等个人信息不入卡。
import {
  verifyNpmCatalogDraft,
  type NpmCatalogDraft,
} from './npm-registry-catalog-draft';
export type NpmCatalogCard = Omit<NpmCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateNpmCatalogCard(v: unknown): NpmCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('npm card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('npm card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NpmCatalogDraft;
  const r = verifyNpmCatalogDraft(draft);
  if (!r.ok) throw new Error(`npm card invalid: ${r.errors.join(',')}`);
  if (!draft.query.includes('text=react') || !draft.query.includes('size=3')) {
    throw new Error('npm query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.version || !e.license) throw new Error('npm entry identity incomplete');
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('npm totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('npm fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NpmCatalogDraft };
