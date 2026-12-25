#!/usr/bin/env python3
"""Meaning-engine multilingual translation-gateway retrieval, cell 1. Local only.

Principle (helmsman 2026-12-25 11:40): retrieval must pass through many
languages; all languages together act as a translation gateway. Original
query terms and translated terms search in parallel; evidence keeps the
original text plus language labels. Translation is never passed off as the
original.
"""
import json, os, re, sys, time, collections, unicodedata
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE, 'semantic-retrieval-baseline-20261225'))
from retrieval import Index, relevant

LANGS = ['zh', 'en', 'de', 'fr', 'ja', 'ko', 'es']
# Concept lexicon: one concept, one term per language. This is the gateway
# dictionary; production must grow it from source glossaries, not by hand.
LEXICON = {
    'germany':      {'zh': '德国', 'en': 'Germany', 'de': 'Deutschland', 'fr': 'Allemagne', 'ja': 'ドイツ', 'ko': '독일', 'es': 'Alemania'},
    'china':        {'zh': '中国', 'en': 'China', 'de': 'China', 'fr': 'Chine', 'ja': '中国', 'ko': '중국', 'es': 'China'},
    'japan':        {'zh': '日本', 'en': 'Japan', 'de': 'Japan', 'fr': 'Japon', 'ja': '日本', 'ko': '일본', 'es': 'Japón'},
    'alaska':       {'zh': '阿拉斯加', 'en': 'Alaska', 'de': 'Alaska', 'fr': 'Alaska', 'ja': 'アラスカ', 'ko': '알래스카', 'es': 'Alaska'},
    'population':   {'zh': '人口', 'en': 'population', 'de': 'Bevölkerung', 'fr': 'population', 'ja': '人口', 'ko': '인구', 'es': 'población'},
    'unemployment': {'zh': '失业率', 'en': 'unemployment rate', 'de': 'Arbeitslosigkeit', 'fr': 'chômage', 'ja': '失業率', 'ko': '실업률', 'es': 'desempleo'},
    'life_expectancy': {'zh': '预期寿命', 'en': 'life expectancy', 'de': 'Lebenserwartung', 'fr': 'espérance de vie', 'ja': '平均寿命', 'ko': '기대수명', 'es': 'esperanza de vida'},
    'earthquake':   {'zh': '地震', 'en': 'earthquake', 'de': 'Erdbeben', 'fr': 'séisme', 'ja': '地震', 'ko': '지진', 'es': 'terremoto'},
    'renewable_electricity': {'zh': '可再生电力', 'en': 'renewable electricity', 'de': 'erneuerbare Elektrizität', 'fr': 'électricité renouvelable', 'ja': '再生可能エネルギー電力', 'ko': '재생에너지 전력', 'es': 'electricidad renovable'},
    'exports':      {'zh': '出口', 'en': 'exports', 'de': 'Exporte', 'fr': 'exportations', 'ja': '輸出', 'ko': '수출', 'es': 'exportaciones'},
}
# Six real intents anchored to real entries; relevance by predicate over docs.
INTENTS = [
    ('germany_population_2024', ['germany', 'population'], '2024',
     dict(any=['Germany', 'DEU'], all=['2024'], any2=['population', 'Population'])),
    ('china_unemployment', ['china', 'unemployment'], '',
     dict(src=['ilostat'], all=['China'])),
    ('japan_life_expectancy_2021', ['japan', 'life_expectancy'], '2021',
     dict(src=['who'], all=['2021'], any=['JPN', 'Japan'])),
    ('alaska_earthquake', ['alaska', 'earthquake'], '',
     dict(src=['usgs'], all=['Alaska'])),
    ('renewable_electricity', ['renewable_electricity'], '',
     dict(src=['owid'], all=['renewable'])),
    ('china_exports_2023', ['china', 'exports'], '2023',
     dict(src=['uncomtrade'], all=['2023'], any=['CHN', 'China'])),
]

def norm(s):
    return unicodedata.normalize('NFKD', str(s)).lower()

def detect_lang(q):
    if re.search(r'[\u3040-\u30ff]', q): return 'ja'
    if re.search(r'[\uac00-\ud7a3]', q): return 'ko'
    if re.search(r'[\u4e00-\u9fff]', q):
        # Japanese kanji-only terms collide with zh; lexicon match decides later.
        return 'zh'
    qn = ' ' + norm(q) + ' '
    hits = {}
    for concept, terms in LEXICON.items():
        for lang, term in terms.items():
            if lang in ('zh', 'ja', 'ko'): continue
            if norm(term) in qn:
                hits[lang] = hits.get(lang, 0) + 1
    if hits:
        return max(hits, key=hits.get)
    return 'en'

def match_concepts(q):
    """Gateway intent parse: which concepts does this query carry, any language?"""
    qn = norm(q)
    found = []
    for concept, terms in LEXICON.items():
        for lang, term in terms.items():
            if norm(term) and norm(term) in qn:
                found.append((concept, lang, term))
                break
    return found

def gateway_variants(q):
    """Original + one translated variant per language, each language-labelled."""
    concepts = [c for c, _, _ in match_concepts(q)]
    years = re.findall(r'\b(?:19|20)\d\d\b', q)
    variants = [{'lang': detect_lang(q), 'query': q, 'kind': 'original'}]
    for lang in LANGS:
        terms = [LEXICON[c][lang] for c in concepts if lang in LEXICON[c]]
        if not terms: continue
        vq = ' '.join(terms + years)
        if lang == 'en':
            codes = [ENTITY_CODES[c] for c in concepts if c in ENTITY_CODES]
            if codes: vq = vq + ' ' + ' '.join(codes)
        if norm(vq) != norm(q):
            variants.append({'lang': lang, 'query': vq, 'kind': 'translated'})
    return concepts, variants

ENTITY_CODES = {'germany': 'DEU', 'china': 'CHN', 'japan': 'JPN'}
STOP = {'de','la','le','les','du','des','el','los','las','und','der','die','das'}
SOURCE_LANG = {'govdatade': 'de', 'datagouvfr': 'fr', 'datigovit': 'it',
               'dataoverheidnl': 'nl', 'egovjapan': 'ja', 'datagokr': 'ko',
               'datosgobes': 'es', 'dadosgovbr': 'pt', 'datagovtnz': 'en'}

def doc_lang(d):
    if d['source'] in SOURCE_LANG: return SOURCE_LANG[d['source']]
    t = d['title'] or d['text'][:200]
    if re.search(r'[\u3040-\u30ff]', t): return 'ja'
    if re.search(r'[\uac00-\ud7a3]', t): return 'ko'
    if re.search(r'[\u4e00-\u9fff]', t): return 'zh'
    return 'en'

def gateway_search(idx, q, k=10):
    t0 = time.perf_counter()
    concepts, variants = gateway_variants(q)
    weights = {'original': 1.0}
    fused = {}
    for v in variants:
        w = 1.2 if v['kind'] == 'original' else (1.0 if v['lang'] == 'en' else 0.7 if v['lang'] == 'zh' else 0.35)
        # Non zh/en variants search baseline BM25 (no zh/en alias expansion noise);
        # stopwords stripped from the search form, original variant kept for evidence.
        search_q = ' '.join(t for t in v['query'].split() if norm(t) not in STOP)
        mode = 'fusion' if v['kind'] == 'original' or v['lang'] in ('en', 'zh') else 'baseline'
        res, _ = idx.search(search_q, mode, 20)
        for rank, r in enumerate(res, 1):
            slot = fused.setdefault(r['doc_id'], {'rrf': 0.0, 'base': r, 'matched_langs': [], 'matched_variants': []})
            slot['rrf'] += w / (60 + rank)
            if v['lang'] not in slot['matched_langs']:
                slot['matched_langs'].append(v['lang'])
            slot['matched_variants'].append({'lang': v['lang'], 'query': v['query'], 'rank': rank})
    ranked = sorted(fused.values(), key=lambda x: -x['rrf'])[:k]
    by_id = {d['doc_id']: d for d in idx.docs}
    out = []
    for slot in ranked:
        r = dict(slot['base'])
        d = by_id[r['doc_id']]
        r['score'] = round(slot['rrf'], 6)
        r['matched_langs'] = slot['matched_langs']
        r['matched_variants'] = slot['matched_variants']
        r['evidence_lang'] = doc_lang(d)          # language of the original evidence
        r['evidence_title_original'] = d['title'][:160]  # original text, not translation
        out.append(r)
    lat = (time.perf_counter() - t0) * 1000
    return out, lat, concepts, variants

def build_queries():
    qs = []
    for intent, concepts, year, spec in INTENTS:
        for lang in LANGS:
            q = ' '.join([LEXICON[c][lang] for c in concepts] + ([year] if year else []))
            qs.append(dict(intent=intent, lang=lang, query=q, spec=spec))
    return qs

def score_rows(idx, mode):
    rows, lat = [], []
    for item in build_queries():
        rel = set(relevant(idx, item['spec']))
        if mode == 'direct':
            res, l = idx.search(item['query'], 'fusion', 10)
            concepts, variants = [], [{'lang': item['lang'], 'query': item['query'], 'kind': 'original'}]
        else:
            res, l, concepts, variants = gateway_search(idx, item['query'], 10)
        lat.append(l)
        ids = [r['doc_id'] for r in res]
        hit5 = len(set(ids[:5]) & rel); hit10 = len(set(ids[:10]) & rel)
        rr = 0
        for i, x in enumerate(ids, 1):
            if x in rel: rr = 1 / i; break
        rows.append(dict(intent=item['intent'], lang=item['lang'], query=item['query'],
                         detected_lang=detect_lang(item['query']),
                         concepts=concepts, variants=variants,
                         relevant=len(rel),
                         recall5=round(hit5 / max(1, min(5, len(rel))), 4) if rel else None,
                         recall10=round(hit10 / max(1, min(10, len(rel))), 4) if rel else None,
                         precision5=round(hit5 / 5, 4), rr=round(rr, 4),
                         top5=ids[:5],
                         sources_top5=sorted(set(r['source'] for r in res[:5])),
                         evidence_langs_top5=sorted(set(r.get('evidence_lang', 'en') for r in res[:5])),
                         evidence_complete=all(r['entry_sha256'] and r['entries_file'] for r in res[:5]),
                         top5_detail=res[:5]))
    def agg(rs):
        return dict(n=len(rs),
                    recall5=round(sum(r['recall5'] or 0 for r in rs) / len(rs), 4),
                    recall10=round(sum(r['recall10'] or 0 for r in rs) / len(rs), 4),
                    precision5=round(sum(r['precision5'] for r in rs) / len(rs), 4),
                    mrr=round(sum(r['rr'] for r in rs) / len(rs), 4),
                    avg_sources_top5=round(sum(len(r['sources_top5']) for r in rs) / len(rs), 2))
    by_lang = {lang: agg([r for r in rows if r['lang'] == lang]) for lang in LANGS}
    by_intent = {i: agg([r for r in rows if r['intent'] == i]) for i, _, _, _ in INTENTS}
    return dict(overall=agg(rows), by_lang=by_lang, by_intent=by_intent,
                latency_ms_avg=round(sum(lat) / len(lat), 3),
                latency_ms_max=round(max(lat), 3), rows=rows)

if __name__ == '__main__':
    idx = Index()
    direct = score_rows(idx, 'direct')
    gateway = score_rows(idx, 'gateway')
    result = dict(
        generated='2026-12-25', docs=len(idx.docs),
        sources_with_entries=len(set(d['source'] for d in idx.docs)),
        languages=LANGS, intents=[i for i, _, _, _ in INTENTS],
        queries=len(build_queries()),
        lexicon_concepts=len(LEXICON),
        direct={k: v for k, v in direct.items() if k != 'rows'},
        gateway={k: v for k, v in gateway.items() if k != 'rows'},
        direct_rows=direct['rows'], gateway_rows=gateway['rows'],
        boundaries=dict(local_only=True, gw_connected=False, aladdin_delivered=False,
                        perfect=False, all_languages=False,
                        note='7 languages x 6 intents on 384 local entries; hand lexicon, '
                             'no machine-translation service, no embedding, corpus mostly English; '
                             'not all-language perfect'))
    json.dump(result, open(os.path.join(OUT, 'results.json'), 'w'), ensure_ascii=False, indent=2)
    print(json.dumps({k: result[k] for k in ('docs', 'sources_with_entries', 'queries', 'direct', 'gateway')},
                     ensure_ascii=False, indent=2))
