// Hugging Face 模型检索真读回读校验（CMD254·liudi-real-s6e5-1225）
// 清单复抓 1677B sha 与目录卡全等、totalResults=null 未漂移
// （无 X-Total-Count 总数头不垫数，search=climate 按 downloads
// 降序查询口径，样本第一页三条非全部模型明细）；逐 id 官方
// /api/models/{id} 真抓 3/3 HTTP200，id/downloads/likes/
// pipelineTag 与目录卡 match 3/3，downloads 无漂移；
// 样本不收 tags/_id/createdAt。
import type { HuggingFaceCatalogCard } from './huggingface-models-catalog-card';
export interface HuggingFaceReadbackEntry { id: string; downloads: number; likes: number; pipelineTag: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HuggingFaceTrueReadback { source: 'huggingface-models'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchSha256: string; trueReadback: 'done'; entries: HuggingFaceReadbackEntry[]; accepted: false; price: null; }
export function validateHuggingFaceTrueReadback(card: HuggingFaceCatalogCard, rb: any): HuggingFaceTrueReadback {
  if (!rb || rb.source !== 'huggingface-models' || rb.trueReadback !== 'done') throw new Error('huggingface-models readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('huggingface-models readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('huggingface-models readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.downloads !== c.downloads || e.likes !== c.likes || e.pipelineTag !== c.pipelineTag || 'tags' in e || '_id' in e || 'createdAt' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`huggingface-models readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('huggingface-models readback accepted/price');
  return rb as HuggingFaceTrueReadback;
}
