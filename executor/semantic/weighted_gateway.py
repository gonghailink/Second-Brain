#!/usr/bin/env python3
"""Meaning-engine all-language gateway: speaker-weighted resource allocation.

Helmsman 2026-12-25 11:43: allocate by authoritative language kinds and
how many people use each language. Local only; not deployed, no gw delivery.
"""
import json, math, os, sys, time
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE, 'semantic-retrieval-baseline-20261225'))
sys.path.insert(0, os.path.join(BASE, 'semantic-retrieval-multilingual-gateway-20261225'))
from retrieval import Index, relevant
import multilingual_gateway as gw

# Ethnologue 2025 total speakers (L1+L2, millions), secondary summaries
# cross-checked 2026-12-25. UNESCO: ~7,000 languages in use / 8,324 documented.
# ISO 639 gives the authoritative code registry; Ethnologue/SIL speaker counts.
SPEAKERS_M = {
    'en': ('English', 1528), 'zh': ('Mandarin Chinese', 1184),
    'hi': ('Hindi', 609), 'es': ('Spanish', 558),
    'ar': ('Modern Standard Arabic', 335), 'fr': ('French', 312),
    'bn': ('Bengali', 284), 'pt': ('Portuguese', 267),
    'ru': ('Russian', 253), 'id': ('Indonesian', 252),
    'ur': ('Urdu', 246), 'de': ('Standard German', 134),
    'ja': ('Japanese', 126), 'ko': ('Korean', 82),
}
MAX_M = max(v[1] for v in SPEAKERS_M.values())

def weight_table():
    rows = []
    total = sum(v[1] for v in SPEAKERS_M.values())
    for code, (name, m) in sorted(SPEAKERS_M.items(), key=lambda x: -x[1][1]):
        share = m / MAX_M
        rows.append(dict(
            iso639_1=code, language=name, total_speakers_m=m,
            share_of_table=round(m / total, 6),
            linear_weight=round(share, 6),
            # Floor protects small languages: nobody falls below 0.35.
            sqrt_floor_weight=round(0.35 + 0.65 * math.sqrt(share), 6),
            # Retrieval depth budget per language variant: 10..30 docs.
            depth_budget=int(round(10 + 20 * math.sqrt(share))),
            in_gateway_cell1=code in gw.LANGS))
    return rows

WEIGHTS = {r['iso639_1']: r for r in weight_table()}

def variant_weight(v, mode):
    hand = 1.2 if v['kind'] == 'original' else (1.0 if v['lang'] == 'en' else 0.7 if v['lang'] == 'zh' else 0.35)
    if mode in ('hand', 'speaker_depth_only'):
        return hand
    if mode == 'equal':
        return 1.2 if v['kind'] == 'original' else 0.7
    w = WEIGHTS[v['lang']]
    if mode == 'speaker_linear':
        base = w['linear_weight']
    elif mode == 'speaker_hybrid':
        # Speaker weight allocates resource; corpus-match hand weight ranks.
        # Geometric mean keeps both signals without letting either dominate.
        base = math.sqrt(hand * w['sqrt_floor_weight']) if v['kind'] != 'original' else hand
        return base
    elif mode == 'speaker_modulated':
        # Adopted: speaker population modulates, never replaces, corpus match.
        # w = hand * (0.85 + 0.5*sqrt(speakers/max)); floor keeps small
        # languages alive, sqrt stops English/Mandarin crushing the rest.
        if v['kind'] == 'original':
            return hand
        return hand * (0.85 + 0.5 * math.sqrt(w['linear_weight']))
    else:
        base = w['sqrt_floor_weight']
    return 1.2 if v['kind'] == 'original' else base

def variant_depth(v, mode):
    # Adopted mode keeps query depth equal: speaker depth budget is for
    # construction/lexicon/source investment priority, because deeper
    # English/Chinese variants only added ranking noise in this corpus.
    if mode in ('hand', 'equal', 'speaker_modulated'):
        return 20
    return WEIGHTS[v['lang']]['depth_budget']

def search(idx, q, mode, k=10):
    t0 = time.perf_counter()
    concepts, variants = gw.gateway_variants(q)
    fused = {}
    budget = 0
    for v in variants:
        depth = variant_depth(v, mode)
        budget += depth
        search_q = ' '.join(t for t in v['query'].split() if gw.norm(t) not in gw.STOP)
        smode = 'fusion' if v['kind'] == 'original' or v['lang'] in ('en', 'zh') else 'baseline'
        res, _ = idx.search(search_q, smode, depth)
        w = variant_weight(v, mode)
        for rank, r in enumerate(res, 1):
            slot = fused.setdefault(r['doc_id'], {'rrf': 0.0, 'base': r, 'matched_langs': []})
            slot['rrf'] += w / (60 + rank)
            if v['lang'] not in slot['matched_langs']:
                slot['matched_langs'].append(v['lang'])
    ranked = sorted(fused.values(), key=lambda x: -x['rrf'])[:k]
    by_id = {d['doc_id']: d for d in idx.docs}
    out = []
    for slot in ranked:
        r = dict(slot['base'])
        d = by_id[r['doc_id']]
        r['score'] = round(slot['rrf'], 6)
        r['matched_langs'] = slot['matched_langs']
        r['evidence_lang'] = gw.doc_lang(d)
        r['evidence_title_original'] = d['title'][:160]
        out.append(r)
    return out, (time.perf_counter() - t0) * 1000, budget

def score(idx, mode):
    rows, lat, budgets = [], [], []
    for item in gw.build_queries():
        rel = set(relevant(idx, item['spec']))
        res, l, budget = search(idx, item['query'], mode, 10)
        lat.append(l); budgets.append(budget)
        ids = [r['doc_id'] for r in res]
        hit5 = len(set(ids[:5]) & rel); hit10 = len(set(ids[:10]) & rel)
        rr = next((1 / i for i, x in enumerate(ids, 1) if x in rel), 0)
        rows.append(dict(intent=item['intent'], lang=item['lang'], query=item['query'],
                         relevant=len(rel), budget=budget,
                         recall5=round(hit5 / max(1, min(5, len(rel))), 4) if rel else None,
                         recall10=round(hit10 / max(1, min(10, len(rel))), 4) if rel else None,
                         precision5=round(hit5 / 5, 4), rr=round(rr, 4), top5=ids[:5],
                         sources_top5=sorted(set(r['source'] for r in res[:5]))))
    def agg(rs):
        return dict(n=len(rs),
                    recall5=round(sum(r['recall5'] or 0 for r in rs) / len(rs), 4),
                    recall10=round(sum(r['recall10'] or 0 for r in rs) / len(rs), 4),
                    precision5=round(sum(r['precision5'] for r in rs) / len(rs), 4),
                    mrr=round(sum(r['rr'] for r in rs) / len(rs), 4),
                    avg_sources_top5=round(sum(len(r['sources_top5']) for r in rs) / len(rs), 2))
    return dict(overall=agg(rows),
                by_lang={lang: agg([r for r in rows if r['lang'] == lang]) for lang in gw.LANGS},
                latency_ms_avg=round(sum(lat) / len(lat), 3),
                budget_docs_avg=round(sum(budgets) / len(budgets), 2),
                rows=rows)

if __name__ == '__main__':
    idx = Index()
    modes = ['hand', 'equal', 'speaker_linear', 'speaker_sqrt_floor', 'speaker_depth_only', 'speaker_hybrid', 'speaker_modulated']
    scored = {m: score(idx, m) for m in modes}
    result = dict(
        generated='2026-12-25', docs=len(idx.docs),
        sources_with_entries=len(set(d['source'] for d in idx.docs)),
        queries=len(gw.build_queries()), languages_tested=gw.LANGS,
        source_calibre=dict(
            language_registry='ISO 639 (authoritative language codes)',
            speaker_counts='Ethnologue 2025 total speakers L1+L2, millions; secondary summaries cross-checked, estimates',
            world_languages='UNESCO: 8324 documented, about 7000 still in use',
            note='Mandarin counted separately from other Chinese varieties; Modern Standard Arabic separate from dialects; macrolanguage handling must be explicit'),
        formula=dict(
            linear_weight='speakers_m / max_speakers_m',
            sqrt_floor_weight='0.35 + 0.65 * sqrt(speakers_m / max_speakers_m)',
            depth_budget='round(10 + 20 * sqrt(speakers_m / max_speakers_m)) construction-investment priority units',
            adopted_query_weight='hand_corpus_match * (0.85 + 0.5*sqrt(speakers_m/max_speakers_m)), original=1.2, query depth fixed 20',
            original_query_weight=1.2,
            rationale='More speakers get more construction resource and a ranking modulation; sqrt compression plus floor stops small languages being starved, and speaker weight never replaces corpus-language match'),
        weight_table=weight_table(),
        modes={m: {k: v for k, v in scored[m].items() if k != 'rows'} for m in modes},
        rows={m: scored[m]['rows'] for m in modes},
        boundaries=dict(local_only=True, gw_connected=False, aladdin_delivered=False,
                        perfect=False, all_languages=False,
                        note='14-language weight table, only 7 languages have lexicon/query test; '
                             'speaker counts are estimates and change by edition; corpus 384 entries mostly English; '
                             'weights allocate resource, they do not create missing language data'))
    json.dump(result, open(os.path.join(OUT, 'results.json'), 'w'), ensure_ascii=False, indent=2)
    json.dump(dict(source_calibre=result['source_calibre'], formula=result['formula'],
                   weight_table=result['weight_table']),
              open(os.path.join(OUT, 'language_weights.json'), 'w'), ensure_ascii=False, indent=2)
    print(json.dumps({m: result['modes'][m] for m in modes}, ensure_ascii=False, indent=2))
