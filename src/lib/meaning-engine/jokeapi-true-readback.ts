// JokeAPI 笑话目录 真读回读校验（CMD254·liudi-real-s6k78-1225）
// 复抓 v2.jokeapi.dev/joke/Any?amount=3&safe-mode
// HTTP200 1631B，随机列表漂移如实标注：目录卡 ids
// 73/170/80，复抓 ids 52/211/41，listMatchCount=0；
// 按 id 复抓 ?idRange={id} category/type/id match 3/3。
// amount=3 是查询量非全集总数，
// refetchTotalResults=null 不垫数，/joke/Any 口径、
// 非 JokeAPI 全集，不收 joke/setup/delivery/flags 明细。
import type { JokeapiCatalogCard } from './jokeapi-catalog-card';
export interface JokeapiReadbackEntry { category: string; type: string; id: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface JokeapiTrueReadback { source: 'jokeapi'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; listMatchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: JokeapiReadbackEntry[]; note: string; accepted: false; price: null; }
const EXPECTED: Record<number, { bytes: number; sha256: string }> = {
  73: { bytes: 395, sha256: 'd463882d2fa420354ecb9499b62913a0082583061ee559be201f688bd88347b7' },
  170: { bytes: 445, sha256: 'e6465df5e78ce9ea1c832a86d0024971c98cbcb5c5d144080c71e19598c643a0' },
  80: { bytes: 438, sha256: 'dca444eb68087ec7048adeb12b5839e7fb7e382d2f4058c8dba25aefb9495b4d' },
};
export function validateJokeapiTrueReadback(card: JokeapiCatalogCard, rb: any): JokeapiTrueReadback {
  if (!rb || rb.source !== 'jokeapi' || rb.trueReadback !== 'done') throw new Error('jokeapi readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('jokeapi readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.listMatchCount !== 0 || rb.refetchTotalResults !== null || rb.refetchBytes !== 1631 || rb.refetchSha256 !== '967d2de04e0dc6ca0b2349259d081dfbf380475f7592a049633072d4e792cfd7' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('jokeapi readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    const exp = EXPECTED[c.id];
    if (e.category !== c.category || e.type !== c.type || e.id !== c.id || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== exp.bytes || e.refetchSha256 !== exp.sha256) throw new Error(`jokeapi readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('/joke/Any query scope') || !String(rb.note).includes('not whole JokeAPI') || !String(rb.note).includes('category/type/id only') || !String(rb.note).includes('random list drift')) throw new Error('jokeapi readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('jokeapi readback accepted/price');
  return rb as JokeapiTrueReadback;
}
