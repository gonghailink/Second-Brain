// 意义引擎第一百四十八门 Arch Linux 软件包搜索正式目录卡
// (CMD254·liudi-real-s6k10-1225)
// 草案证据（hundredfortyeight-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口明示 count=2410，totalResults 保留
// q=python 查询口径非全集，样本前三条非全部软件包明细；样本只收
// pkgname/repo/arch/pkgver/pkgrel/licenses/compressedSize，不收
// maintainers/packager/depends/pkgdesc 明细；许可 unchecked、商用不假设。
import {
  verifyArchLinuxCatalogDraft,
  type ArchLinuxCatalogDraft,
} from './archlinux-packages-catalog-draft';
export type ArchLinuxCatalogCard = Omit<ArchLinuxCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = ['accerciser', 'amd-debug-tools', 'ansible'];
export function validateArchLinuxCatalogCard(v: unknown): ArchLinuxCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('archlinux-packages card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('archlinux-packages card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ArchLinuxCatalogDraft;
  const r = verifyArchLinuxCatalogDraft(draft);
  if (!r.ok) throw new Error(`archlinux-packages card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=python') throw new Error('archlinux-packages query scope mismatch');
  if (draft.totalResults !== 2410) {
    throw new Error('archlinux-packages totalResults must stay interface-given count=2410 (q=python scope)');
  }
  const names = draft.entries.map((e) => e.pkgname);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('archlinux-packages entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['maintainers', 'packager', 'depends', 'pkgdesc']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`archlinux-packages entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('archlinux-packages fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ArchLinuxCatalogDraft };
