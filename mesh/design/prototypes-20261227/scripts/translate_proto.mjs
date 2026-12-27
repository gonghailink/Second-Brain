// 翻译网关样机（本地纯逻辑，未接总线/未部署/sellable=0）
// 定版：原词译词并行、原文证据带语言标签、权重按语言人数配置；
// 首格实测7语、登记14语，未测标pending，不冒充全覆盖。
export const REGISTRY = [
  // measured: 首格实测格（骨架权重占位，人数源/校准待指挥官定版）
  { lang: 'en', status: 'measured', speakers_m: 1500 },
  { lang: 'zh', status: 'measured', speakers_m: 1100 },
  { lang: 'es', status: 'measured', speakers_m: 560 },
  { lang: 'de', status: 'measured', speakers_m: 130 },
  { lang: 'fr', status: 'measured', speakers_m: 310 },
  { lang: 'ja', status: 'measured', speakers_m: 125 },
  { lang: 'ko', status: 'measured', speakers_m: 80 },
  // pending: 已登记未实测，不参与并行扩展、不报覆盖
  { lang: 'it', status: 'pending', speakers_m: 65 },
  { lang: 'pt', status: 'pending', speakers_m: 260 },
  { lang: 'nl', status: 'pending', speakers_m: 25 },
  { lang: 'sv', status: 'pending', speakers_m: 10 },
  { lang: 'pl', status: 'pending', speakers_m: 40 },
  { lang: 'ru', status: 'pending', speakers_m: 255 },
  { lang: 'ar', status: 'pending', speakers_m: 380 },
];
// 权重=人数对数带（配置可调，地板/上限不写死业务口径，示意人数非真数定版）
export function langWeight(entry, cfg = {}) {
  const floor = cfg.floor ?? 0.65, cap = cfg.cap ?? 1.0, ref = cfg.ref_m ?? 1000;
  if (!entry || !(entry.speakers_m > 0)) return floor;
  const t = Math.min(1, Math.log10(entry.speakers_m + 1) / Math.log10(ref + 1));
  return +(floor + (cap - floor) * t).toFixed(4);
}
export function expandQuery(query, translations = {}, cfg = {}) {
  if (!query) return { ok: false, reason: 'empty_query', terms: [], pending: [] };
  const terms = [{ term: query, lang: 'orig', kind: 'original', weight: 1 }];
  const pending = [];
  for (const e of REGISTRY) {
    const term = translations[e.lang];
    if (e.status !== 'measured') { if (term) pending.push(e.lang); continue; }
    if (!term || term === query) continue;
    terms.push({ term, lang: e.lang, kind: 'translated', weight: langWeight(e, cfg) });
  }
  for (const lang of Object.keys(translations))
    if (!REGISTRY.some(e => e.lang === lang)) pending.push(lang);
  return { ok: true, terms, pending };
}
export function tagEvidence(hit) {
  if (!hit?.text || !hit?.lang) return { ok: false, reason: 'missing_text_or_lang' };
  const reg = REGISTRY.find(e => e.lang === hit.lang);
  return { ok: true, evidence: { text: hit.text, lang: hit.lang, source: hit.source ?? null, url: hit.url ?? null, langStatus: reg?.status ?? 'unregistered' } };
}
export function mergeHits(groups = [], cfg = {}) {
  const seen = new Set(), out = [];
  for (const g of groups) for (const h of g.hits ?? []) {
    const t = tagEvidence(h); if (!t.ok) continue;
    const key = `${h.url ?? ''}|${h.text}`;
    if (seen.has(key)) continue; seen.add(key);
    const reg = REGISTRY.find(e => e.lang === g.lang);
    const w = g.kind === 'original' || g.lang === 'orig' ? 1 : (g.weight ?? (reg ? langWeight(reg, cfg) : (cfg.floor ?? 0.65)));
    out.push({ ...t.evidence, viaLang: g.lang, score: +((h.score ?? 0) * w).toFixed(4) });
  }
  return out.sort((a, b) => b.score - a.score);
}
export function coverage() {
  const measured = REGISTRY.filter(e => e.status === 'measured').length;
  return { registered: REGISTRY.length, measured, pending: REGISTRY.length - measured, fullCoverage: false };
}
function selftest() {
  let pass = 0, fail = 0; const ck = (c, n) => { c ? pass++ : (fail++, console.error('FAIL', n)); };
  const cov = coverage();
  ck(cov.registered === 14 && cov.measured === 7 && cov.pending === 7 && cov.fullCoverage === false, 'coverage14/7/7');
  const q = expandQuery('芯片出口管制', { en: 'chip export controls', ja: '半導体輸出規制', it: 'controlli export chip', xx: 'x', de: '' });
  ck(q.ok && q.terms.length === 3 && q.terms[0].kind === 'original' && q.terms[0].weight === 1, 'parallel_orig_first');
  ck(q.pending.includes('it') && q.pending.includes('xx'), 'pending_not_expanded');
  ck(expandQuery('', { en: 'x' }).ok === false, 'empty_query_refused');
  ck(langWeight(REGISTRY[0]) > langWeight(REGISTRY[6]), 'weight_by_speakers');
  ck(langWeight(REGISTRY[0], { floor: 0.5, cap: 0.9 }) <= 0.9, 'weight_configurable');
  ck(tagEvidence({ text: 'x' }).ok === false, 'evidence_needs_lang');
  ck(tagEvidence({ text: '原文', lang: 'it' }).evidence.langStatus === 'pending', 'evidence_pending_label');
  const m = mergeHits([
    { lang: 'orig', kind: 'original', hits: [{ text: '芯片管制收紧', lang: 'zh', url: 'u0', score: 10 }] },
    { lang: 'en', hits: [{ text: 'controls tightened', lang: 'en', url: 'u1', score: 10 }, { text: 'no lang', url: 'u2', score: 99 }] },
    { lang: 'ja', hits: [{ text: 'controls tightened', lang: 'en', url: 'u1', score: 9 }] },
  ]);
  ck(m.length === 2 && m[0].viaLang === 'orig' && m[0].score === 10, 'merge_orig_weight1_dedup_nolang_dropped');
  console.log(`selftest ok pass=${pass} fail=${fail} registered=14 measured=7 pending=7 fullCoverage=false sellable=0`);
  if (fail) process.exit(1);
}
if (process.argv.includes('--selftest')) selftest();
else console.log(JSON.stringify(coverage()));
