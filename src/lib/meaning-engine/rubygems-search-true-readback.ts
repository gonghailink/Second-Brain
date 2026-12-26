// RubyGems 包搜索真读回读校验（CMD254·liudi-real-s3k6-1225）
// 复抓官方端点 search.json?query=rails HTTP200 25387B 同字节数，
// 身份 name/version/licenses/platform match 3/3；downloads 为
// 实时计数三处上漂如实记（非身份），sha 因漂移不同；接口未给
// 总数 totalResults=null 不垫数；样本不收 authors/info/metadata。
import type { RubyGemsCatalogCard } from './rubygems-search-catalog-card';
export interface RubyGemsReadbackEntry { name: string; version: string; licenses: string[]; platform: string; refetchDownloads: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface RubyGemsTrueReadback { source: 'rubygems-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: RubyGemsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateRubyGemsTrueReadback(card: RubyGemsCatalogCard, rb: any): RubyGemsTrueReadback {
  if (!rb || rb.source !== 'rubygems-search' || rb.trueReadback !== 'done') throw new Error('rubygems readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('rubygems readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 25387 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== '584ac18435f237f78b18fe5181fd079032763a37451758dc96982bdf36778367' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('rubygems readback counts');
  const expectedDownloads = [837183284, 151600322, 756138633];
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.version !== c.version || JSON.stringify(e.licenses) !== JSON.stringify(c.licenses) || e.platform !== c.platform || e.refetchDownloads !== expectedDownloads[i] || e.refetchDownloads < c.downloads || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`rubygems readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('837182168->837183284') || !String(rb.note).includes('totalResults=null')) throw new Error('rubygems readback drift note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('rubygems readback accepted/price');
  return rb as RubyGemsTrueReadback;
}
