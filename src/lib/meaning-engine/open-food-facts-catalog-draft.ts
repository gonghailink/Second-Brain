// 意义引擎第二十七门 Open Food Facts 目录草案核（CMD254·liudi-real-s1ah-1225）
// 侦察真抓:world.openfoodfacts.org 官方 API v2(无 key),/api/v2/search
// categories_tags_en=chocolates&page_size=3;count=34894 为该品类查询口径,
// 非全部食品库。包装食品产品域,与前二十六门不同域。
// MusicBrainz 同轮真抓 HTTP503 busy,已拒并留痕(见交付报告);
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface OpenFoodFactsEntry {
  code: string; productName: string; brands: string; nutriscoreGrade: string;
}
export interface OpenFoodFactsCatalogDraft {
  source: 'open-food-facts'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpenFoodFactsEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPEN_FOOD_FACTS_ENDPOINT =
  'https://world.openfoodfacts.org/api/v2/search?categories_tags_en=chocolates&fields=code,product_name,brands,nutriscore_grade&page_size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^\d{8,14}$/;
const GRADE_SET = new Set(['a', 'b', 'c', 'd', 'e', 'unknown', 'not-applicable']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`open-food-facts ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`open-food-facts ${w} invalid`);
  return v;
}
export function parseOpenFoodFacts(jsonText: string, limit = 3): { entries: OpenFoodFactsEntry[]; count: number } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('open-food-facts json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.count !== 'number' || !Number.isInteger(r.count) || r.count < 0) throw new Error('open-food-facts count invalid');
  if (!Array.isArray(r.products) || r.products.length === 0) throw new Error('open-food-facts products missing');
  const seen = new Set<string>(); const entries: OpenFoodFactsEntry[] = [];
  for (const raw of r.products.slice(0, limit)) {
    const p = rec(raw, 'products[]');
    const code = str(p.code, 'code');
    if (!CODE_RE.test(code)) throw new Error('open-food-facts code format invalid');
    if (seen.has(code)) throw new Error(`open-food-facts entry duplicate: ${code}`);
    seen.add(code);
    const grade = str(p.nutriscore_grade, 'nutriscore_grade');
    if (!GRADE_SET.has(grade)) throw new Error('open-food-facts nutriscore_grade invalid');
    entries.push({
      code,
      productName: str(p.product_name, 'product_name'),
      brands: str(p.brands, 'brands'),
      nutriscoreGrade: grade,
    });
  }
  return { entries, count: r.count };
}
export function verifyOpenFoodFactsCatalogDraft(d: OpenFoodFactsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'open-food-facts') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPEN_FOOD_FACTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 34894) errors.push('totalResults');
  if (!d.totalResultsScope.includes('chocolates')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.code));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.code}`);
    if (!e.productName || !e.brands) errors.push(`identity:${e.code}`);
    if (!GRADE_SET.has(e.nutriscoreGrade)) errors.push(`grade:${e.code}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
