// 意义引擎第八十八门 Hugging Face 模型检索目录草案核（CMD254·liudi-real-s6e3-1225）
// 侦察真抓:huggingface.co 官方 /api/models 检索 API(无 key),机器学习
// 模型注册表检索目录;响应未给 X-Total-Count 总数头,totalResults=null
// 诚实不垫数,样本为 search=climate 按 downloads 降序第一页三条,
// 非全部模型明细。ML 模型域,与 GitHub 代码仓、npm/Packagist 包、
// Docker Hub 容器镜像不同域。样本只收
// id/downloads/likes/pipelineTag,不收 tags/_id/createdAt;
// 许可未核(逐模型 license 标签不作一揽子商用假设)、商用不假设,
// 送判/八维/真读恒 pending。
// 候选留痕:CourtListener 检索探针 HTTP 401 未绕,HN Algolia 探针
// HTTP 200 未选。
export interface HuggingFaceModelEntry {
  id: string; downloads: number; likes: number; pipelineTag: string;
}
export interface HuggingFaceModelsCatalogDraft {
  source: 'huggingface-models'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: HuggingFaceModelEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HUGGINGFACE_MODELS_ENDPOINT = 'https://huggingface.co/api/models?search=climate&limit=3&sort=downloads&direction=-1';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`huggingface-models ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseHuggingFaceModels(jsonText: string, limit = 3): { entries: HuggingFaceModelEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('huggingface-models json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('huggingface-models results missing');
  const entries: HuggingFaceModelEntry[] = [];
  for (const raw of root) {
    const e = rec(raw, 'result');
    const { id, downloads, likes, pipeline_tag } = e;
    if (typeof id !== 'string' || !ID_RE.test(id)) throw new Error('huggingface-models id invalid');
    if (!Number.isInteger(downloads) || (downloads as number) < 0) throw new Error('huggingface-models downloads invalid');
    if (!Number.isInteger(likes) || (likes as number) < 0) throw new Error('huggingface-models likes invalid');
    if (typeof pipeline_tag !== 'string' || pipeline_tag.length === 0) throw new Error('huggingface-models pipeline_tag invalid');
    if (entries.length < limit) entries.push({ id, downloads: downloads as number, likes: likes as number, pipelineTag: pipeline_tag });
  }
  return { entries };
}
export function verifyHuggingFaceModelsCatalogDraft(d: HuggingFaceModelsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'huggingface-models') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HUGGINGFACE_MODELS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('search=climate query scope')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.downloads) || e.downloads < 0) errors.push(`downloads:${e.id}`);
    if (!Number.isInteger(e.likes) || e.likes < 0) errors.push(`likes:${e.id}`);
    if (!e.pipelineTag) errors.push(`pipelineTag:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
