// Arch Linux 软件包搜索真读回读校验（CMD254·liudi-real-s6k11-1225）
// 复抓官方端点 packages/search/json/?q=python HTTP200 231808B，
// sha 与目录卡全等无漂移，身份 pkgname/repo/arch/pkgver/pkgrel/
// licenses/compressedSize match 3/3；totalResults=2410 接口明示
// count q=python 查询口径非全集；样本不收 maintainers/packager/
// depends/pkgdesc 明细。
import type { ArchLinuxCatalogCard } from './archlinux-packages-catalog-card';
export interface ArchLinuxReadbackEntry { pkgname: string; repo: string; arch: string; pkgver: string; pkgrel: string; licenses: string[]; compressedSize: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ArchLinuxTrueReadback { source: 'archlinux-packages'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ArchLinuxReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateArchLinuxTrueReadback(card: ArchLinuxCatalogCard, rb: any): ArchLinuxTrueReadback {
  if (!rb || rb.source !== 'archlinux-packages' || rb.trueReadback !== 'done') throw new Error('archlinux readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('archlinux readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 2410 || rb.refetchTotalResults !== card.totalResults || rb.refetchBytes !== 231808 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('archlinux readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.pkgname !== c.pkgname || e.repo !== c.repo || e.arch !== c.arch || e.pkgver !== c.pkgver || e.pkgrel !== c.pkgrel || JSON.stringify(e.licenses) !== JSON.stringify(c.licenses) || e.compressedSize !== c.compressedSize || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`archlinux readback entry mismatch ${e.pkgname}`);
  });
  if (!String(rb.note).includes('match 3/3') || !String(rb.note).includes('totalResults=2410')) throw new Error('archlinux readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('archlinux readback accepted/price');
  return rb as ArchLinuxTrueReadback;
}
