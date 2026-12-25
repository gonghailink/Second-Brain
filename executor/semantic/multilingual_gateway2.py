#!/usr/bin/env python3
"""Meaning-engine multilingual translation-gateway retrieval, cell 2. Local only.

Fixes cell-1 weaknesses: renewable-electricity intent (indicator structured
filter), zh/en slight regression (adaptive variant weights + CJK phrase
coherence demotion). Expands 7 -> 13 languages and 10 -> 20 concepts, and
evaluates on a held-out blind intent set never used for tuning.
Language construction weight follows speaker-population tiers (helmsman
2026-12-25 11:43: authoritative language kinds, weight by number of users);
tiers here are magnitude classes pending an authoritative registry with
sourced speaker counts, not exact counts.
"""
import json, os, re, sys, time, unicodedata
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE, 'semantic-retrieval-baseline-20261225'))
sys.path.insert(0, os.path.join(BASE, 'semantic-retrieval-multilingual-gateway-20261225'))
from retrieval import Index, relevant, flatten
import multilingual_gateway as g1

LANGS = ['zh', 'en', 'de', 'fr', 'ja', 'ko', 'es', 'it', 'nl', 'pt', 'ru', 'ar', 'hi']
# Speaker-population magnitude tiers for construction/variant weight.
# Tier 1 = very large speaker populations; tier 2 = large. Exact counts must
# come from an authoritative registry; none are claimed here.
SPEAKER_TIER = {'en': 1, 'zh': 1, 'hi': 1, 'es': 1, 'ar': 1, 'fr': 1, 'pt': 1, 'ru': 1,
                'de': 2, 'ja': 2, 'ko': 2, 'it': 2, 'nl': 2}
TIER_FACTOR = {1: 1.0, 2: 0.9}

EXTRA = {
    'germany': {'it': 'Germania', 'nl': 'Duitsland', 'pt': 'Alemanha', 'ru': 'Германия', 'ar': 'ألمانيا', 'hi': 'जर्मनी'},
    'china': {'it': 'Cina', 'nl': 'China', 'pt': 'China', 'ru': 'Китай', 'ar': 'الصين', 'hi': 'चीन'},
    'japan': {'it': 'Giappone', 'nl': 'Japan', 'pt': 'Japão', 'ru': 'Япония', 'ar': 'اليابان', 'hi': 'जापान'},
    'alaska': {'it': 'Alaska', 'nl': 'Alaska', 'pt': 'Alasca', 'ru': 'Аляска', 'ar': 'ألاسكا', 'hi': 'अलास्का'},
    'population': {'it': 'popolazione', 'nl': 'bevolking', 'pt': 'população', 'ru': 'население', 'ar': 'السكان', 'hi': 'जनसंख्या'},
    'unemployment': {'it': 'disoccupazione', 'nl': 'werkloosheid', 'pt': 'desemprego', 'ru': 'безработица', 'ar': 'البطالة', 'hi': 'बेरोजगारी'},
    'life_expectancy': {'it': 'speranza di vita', 'nl': 'levensverwachting', 'pt': 'esperança de vida', 'ru': 'продолжительность жизни', 'ar': 'متوسط العمر المتوقع', 'hi': 'जीवन प्रत्याशा'},
    'earthquake': {'it': 'terremoto', 'nl': 'aardbeving', 'pt': 'terremoto', 'ru': 'землетрясение', 'ar': 'زلزال', 'hi': 'भूकंप'},
    'renewable_electricity': {'it': 'elettricità rinnovabile', 'nl': 'hernieuwbare elektriciteit', 'pt': 'eletricidade renovável', 'ru': 'возобновляемая электроэнергия', 'ar': 'الكهرباء المتجددة', 'hi': 'नवीकरणीय बिजली'},
    'exports': {'it': 'esportazioni', 'nl': 'export', 'pt': 'exportações', 'ru': 'экспорт', 'ar': 'الصادرات', 'hi': 'निर्यात'},
}
NEW_CONCEPTS = {
    'india': {'zh': '印度', 'en': 'India', 'de': 'Indien', 'fr': 'Inde', 'ja': 'インド', 'ko': '인도', 'es': 'India', 'it': 'India', 'nl': 'India', 'pt': 'Índia', 'ru': 'Индия', 'ar': 'الهند', 'hi': 'भारत'},
    'usa': {'zh': '美国', 'en': 'United States', 'de': 'Vereinigte Staaten', 'fr': 'États-Unis', 'ja': 'アメリカ', 'ko': '미국', 'es': 'Estados Unidos', 'it': 'Stati Uniti', 'nl': 'Verenigde Staten', 'pt': 'Estados Unidos', 'ru': 'США', 'ar': 'الولايات المتحدة', 'hi': 'संयुक्त राज्य अमेरिका'},
    'france': {'zh': '法国', 'en': 'France', 'de': 'Frankreich', 'fr': 'France', 'ja': 'フランス', 'ko': '프랑스', 'es': 'Francia', 'it': 'Francia', 'nl': 'Frankrijk', 'pt': 'França', 'ru': 'Франция', 'ar': 'فرنسا', 'hi': 'फ्रांस'},
    'gdp': {'zh': '国内生产总值', 'en': 'gross domestic product', 'de': 'Bruttoinlandsprodukt', 'fr': 'produit intérieur brut', 'ja': '国内総生産', 'ko': '국내총생산', 'es': 'producto interior bruto', 'it': 'prodotto interno lordo', 'nl': 'bruto binnenlands product', 'pt': 'produto interno bruto', 'ru': 'валовой внутренний продукт', 'ar': 'الناتج المحلي الإجمالي', 'hi': 'सकल घरेलू उत्पाद'},
    'inflation': {'zh': '通货膨胀', 'en': 'inflation', 'de': 'Inflation', 'fr': 'inflation', 'ja': 'インフレ', 'ko': '인플레이션', 'es': 'inflación', 'it': 'inflazione', 'nl': 'inflatie', 'pt': 'inflação', 'ru': 'инфляция', 'ar': 'التضخم', 'hi': 'मुद्रास्फीति'},
    'mortality': {'zh': '死亡率', 'en': 'mortality', 'de': 'Sterblichkeit', 'fr': 'mortalité', 'ja': '死亡率', 'ko': '사망률', 'es': 'mortalidad', 'it': 'mortalità', 'nl': 'sterfte', 'pt': 'mortalidade', 'ru': 'смертность', 'ar': 'الوفيات', 'hi': 'मृत्यु दर'},
    'capacity': {'zh': '装机容量', 'en': 'installed capacity', 'de': 'installierte Kapazität', 'fr': 'capacité installée', 'ja': '設備容量', 'ko': '설비용량', 'es': 'capacidad instalada', 'it': 'capacità installata', 'nl': 'geïnstalleerde capaciteit', 'pt': 'capacidade instalada', 'ru': 'установленная мощность', 'ar': 'القدرة المركبة', 'hi': 'स्थापित क्षमता'},
    'electricity_production': {'zh': '发电量', 'en': 'electricity production', 'de': 'Stromproduktion', 'fr': "production d'électricité", 'ja': '発電量', 'ko': '전력 생산', 'es': 'producción de electricidad', 'it': 'produzione di elettricità', 'nl': 'elektriciteitsproductie', 'pt': 'produção de eletricidade', 'ru': 'производство электроэнергии', 'ar': 'إنتاج الكهرباء', 'hi': 'बिजली उत्पादन'},
    'dataset': {'zh': '数据集', 'en': 'dataset', 'de': 'Datensatz', 'fr': 'jeu de données', 'ja': 'データセット', 'ko': '데이터셋', 'es': 'conjunto de datos', 'it': 'set di dati', 'nl': 'dataset', 'pt': 'conjunto de dados', 'ru': 'набор данных', 'ar': 'مجموعة بيانات', 'hi': 'डेटासेट'},
    'university': {'zh': '大学', 'en': 'university', 'de': 'Universität', 'fr': 'université', 'ja': '大学', 'ko': '대학교', 'es': 'universidad', 'it': 'università', 'nl': 'universiteit', 'pt': 'universidade', 'ru': 'университет', 'ar': 'جامعة', 'hi': 'विश्वविद्यालय'},
}
LEXICON = {c: dict(t) for c, t in g1.LEXICON.items()}
for c, t in EXTRA.items():
    LEXICON[c].update(t)
LEXICON.update(NEW_CONCEPTS)
ENTITY_CODES = dict(g1.ENTITY_CODES, india='IND', usa='USA', france='FRA')
STOP = g1.STOP | {'di', 'het', 'een', 'van', 'de', 'da', 'do', 'e', 'il', 'lo'}

# Canonical English facets per concept for the structured indicator layer.
FACETS = {
    'germany': [['germany', 'deu', 'deutschland']], 'china': [['china', 'chn']],
    'japan': [['japan', 'jpn']], 'india': [['india', 'ind']],
    'usa': [['united states', 'usa']], 'france': [['france', 'fra']],
    'alaska': [['alaska']], 'population': [['population']],
    'unemployment': [['unemployment']], 'life_expectancy': [['life expectancy']],
    'earthquake': [['earthquake']],
    'renewable_electricity': [['renewable'], ['electricity', 'electrical', 'generation']],
    'exports': [['export', 'fobvalue']], 'gdp': [['gdp', 'ngdp', 'gross domestic']],
    'inflation': [['inflation', 'pcpipch']], 'mortality': [['mortality', 'u5mr', 'mry0t4']],
    'capacity': [['capacity']], 'electricity_production': [['electricity'], ['production']],
    'dataset': [['dataset']], 'university': [['university']],
}
INDICATOR = {'population', 'unemployment', 'life_expectancy', 'renewable_electricity',
             'exports', 'gdp', 'inflation', 'mortality', 'capacity', 'electricity_production'}
STRUCT_KEYS = ('indicator', 'technology', 'product', 'data_type', 'unit', 'title',
               'name', 'label', 'series', 'measure', 'entity', 'country', 'code',
               'place', 'location', 'geo', 'area', 'region', 'reporter', 'ref', 'type', 'flow')
ENTITY_CONCEPTS = {'germany', 'china', 'japan', 'india', 'usa', 'france', 'alaska'}
BONUS_SCALE = 0.5  # moderate: max main-set gain was at 0.75-1.0; held-out decides

def norm(s):
    return unicodedata.normalize('NFKD', str(s)).lower()

def detect_lang(q):
    if re.search(r'[\u3040-\u30ff]', q):
        return 'ja'
    if re.search(r'[\uac00-\ud7a3]', q):
        return 'ko'
    if re.search(r'[\u0400-\u04ff]', q):
        return 'ru'
    if re.search(r'[\u0600-\u06ff]', q):
        return 'ar'
    if re.search(r'[\u0900-\u097f]', q):
        return 'hi'
    if re.search(r'[\u4e00-\u9fff]', q):
        return 'zh'
    qn = ' ' + norm(q) + ' '
    hits = {}
    for concept, terms in LEXICON.items():
        for lang, term in terms.items():
            if lang in ('zh', 'ja', 'ko', 'ru', 'ar', 'hi'):
                continue
            if norm(term) in qn:
                hits[lang] = hits.get(lang, 0) + 1
    if hits:
        return max(hits, key=hits.get)
    return 'en'

def match_concepts(q):
    qn = norm(q)
    found = []
    for concept, terms in LEXICON.items():
        for lang, term in terms.items():
            if norm(term) and norm(term) in qn:
                found.append((concept, lang, term))
                break
    return found

def gateway_variants(q):
    concepts = [c for c, _, _ in match_concepts(q)]
    years = re.findall(r'\b(?:19|20)\d\d\b', q)
    variants = [{'lang': detect_lang(q), 'query': q, 'kind': 'original'}]
    for lang in LANGS:
        terms = [LEXICON[c][lang] for c in concepts if lang in LEXICON[c]]
        if not terms:
            continue
        vq = ' '.join(terms + years)
        if lang == 'en':
            codes = [ENTITY_CODES[c] for c in concepts if c in ENTITY_CODES]
            if codes:
                vq = vq + ' ' + ' '.join(codes)
        if norm(vq) != norm(q):
            variants.append({'lang': lang, 'query': vq, 'kind': 'translated'})
    return concepts, variants

def prepare(idx):
    for d in idx.docs:
        fields = flatten(d['entry'])
        d['struct_fields'] = [(k, norm(v)) for k, v in fields
                              if any(t in k.lower() for t in STRUCT_KEYS)]
        d['struct_text'] = ' '.join(v for _, v in d['struct_fields'])
        d['title_norm'] = norm(d['title'])
        d['text_norm'] = norm(d['text'])
    return idx

def concept_struct_match(d, c):
    facets = FACETS.get(c, [])
    if not facets:
        return False, False, False
    same = any(all(any(s in v for s in facet) for facet in facets)
               for _, v in d['struct_fields'])
    across = all(any(s in d['struct_text'] for s in facet) for facet in facets)
    title_hit = all(any(s in d['title_norm'] for s in facet) for facet in facets)
    return same, across, title_hit

def struct_bonus(d, concepts, years):
    """Conjunctive structured coherence.

    Full bonus only when every query concept matches structured fields;
    partial matches scale by (matched/total)^2 so wrong-entity indicator
    docs cannot crowd out the right entity. A doc whose structured entity
    is a different known entity than the query entity is penalised.
    """
    b, reasons, matched = 0.0, [], 0
    for c in concepts:
        same, across, title_hit = concept_struct_match(d, c)
        if across:
            matched += 1
        if same:
            b += 0.006
            reasons.append(c + ':struct_same_field')
        elif across:
            b += 0.003
            reasons.append(c + ':struct_across_fields')
        if c in INDICATOR and title_hit:
            b += 0.004
            reasons.append(c + ':indicator_title')
    if concepts:
        b *= (matched / len(concepts)) ** 2
    for y in years:
        if y in d['years']:
            b += 0.002 * (matched / len(concepts) if concepts else 1)
            reasons.append('year_match')
    query_entities = [c for c in concepts if c in ENTITY_CONCEPTS]
    for qc in query_entities:
        _, q_across, _ = concept_struct_match(d, qc)
        if q_across:
            continue
        for other in ENTITY_CONCEPTS - {qc}:
            _, o_across, _ = concept_struct_match(d, other)
            if o_across:
                b -= 0.004
                reasons.append('entity_mismatch:' + other)
                break
    return b * BONUS_SCALE, reasons

NON_LATIN = ('zh', 'ja', 'ko', 'ru', 'ar', 'hi')

def gateway_search(idx, q, k=10):
    t0 = time.perf_counter()
    concepts, variants = gateway_variants(q)
    qlang = detect_lang(q)
    years = re.findall(r'\b(?:19|20)\d\d\b', q)
    by_id = {d['doc_id']: d for d in idx.docs}
    fused = {}
    for v in variants:
        if v['kind'] == 'original':
            w = 1.6 if qlang in ('zh', 'en') else 1.2
        else:
            w = 1.0 if v['lang'] == 'en' else 0.7 if v['lang'] == 'zh' else 0.35
            w *= TIER_FACTOR[SPEAKER_TIER[v['lang']]]
            if qlang in ('zh', 'en'):
                w *= 0.6  # strong query language: translated variants assist, not override
        search_q = ' '.join(t for t in v['query'].split() if norm(t) not in STOP)
        mode = 'fusion' if v['kind'] == 'original' or v['lang'] in ('en', 'zh') else 'baseline'
        res, _ = idx.search(search_q, mode, 20)
        script_terms = [t for t in v['query'].split()
                        if re.search(r'[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7a3\u0400-\u04ff\u0600-\u06ff\u0900-\u097f]', t)
                        and len(t) >= 2]
        for rank, r in enumerate(res, 1):
            d = by_id[r['doc_id']]
            factor = 1.0
            if script_terms and v['lang'] in NON_LATIN:
                # Phrase coherence: scattered single-char matches are noise.
                ok = any(norm(t) in d['text_norm'] for t in script_terms)
                if not ok:
                    canon = [LEXICON[c]['en'] for c in concepts if c in LEXICON]
                    ok = any(norm(c) in d['text_norm'] for c in canon)
                if not ok:
                    factor = 0.25
            slot = fused.setdefault(r['doc_id'], {'rrf': 0.0, 'base': r,
                                                  'matched_langs': [], 'matched_variants': []})
            slot['rrf'] += w * factor / (60 + rank)
            if v['lang'] not in slot['matched_langs']:
                slot['matched_langs'].append(v['lang'])
            slot['matched_variants'].append({'lang': v['lang'], 'query': v['query'], 'rank': rank})
    # Structured retrieval channel: docs matching every concept in structured
    # fields enter the pool even if no text variant ranked them top-20.
    if concepts:
        cands = []
        for d in idx.docs:
            if all(concept_struct_match(d, c)[1] for c in concepts):
                b, _ = struct_bonus(d, concepts, years)
                cands.append((b, d))
        cands.sort(key=lambda x: -x[0])
        for rank, (b, d) in enumerate(cands[:20], 1):
            if d['doc_id'] not in fused:
                base = dict(doc_id=d['doc_id'], source=d['source'], score=0.0,
                            reasons=['structured_channel'],
                            entry_sha256=d['entry_sha'], entries_file=d['entries_file'],
                            catalogue_card_sha256=d['catalogue_card_sha256'],
                            title=d['title'][:160])
                fused[d['doc_id']] = {'rrf': 0.8 / (60 + rank), 'base': base,
                                      'matched_langs': [], 'matched_variants': []}
    for doc_id, slot in fused.items():
        b, reasons = struct_bonus(by_id[doc_id], concepts, years)
        slot['rrf'] += b
        slot['struct_reasons'] = reasons
    # Structured hard tier: every concept matched in structured fields (and
    # year, when asked) ranks above partial matches; empty tier falls back
    # to pure fusion order. Within tier, RRF + bonus decides.
    for doc_id, slot in fused.items():
        d = by_id[doc_id]
        tier = 1 if concepts and all(concept_struct_match(d, c)[1] for c in concepts) \
            and all(y in d['years'] for y in years) else 0
        slot['tier'] = tier
        if tier:
            slot['struct_reasons'] = slot.get('struct_reasons', []) + ['structured_tier']
    ranked = sorted(fused.values(), key=lambda x: (-x['tier'], -x['rrf']))[:k]
    out = []
    for slot in ranked:
        r = dict(slot['base'])
        d = by_id[r['doc_id']]
        r['score'] = round(slot['rrf'], 6)
        r['matched_langs'] = slot['matched_langs']
        r['matched_variants'] = slot['matched_variants']
        r['struct_reasons'] = slot['struct_reasons']
        r['evidence_lang'] = g1.doc_lang(d)
        r['evidence_title_original'] = d['title'][:160]
        out.append(r)
    lat = (time.perf_counter() - t0) * 1000
    return out, lat, concepts, variants

# Held-out blind intents: defined after cell-2 fixes were frozen from cell-1
# diagnosis; relevance counts checked, retrieval results not used for tuning.
BLIND_INTENTS = [
    ('india_population_2024', ['india', 'population'], '2024',
     dict(any=['India', 'IND'], all=['2024'], any2=['population', 'Population'])),
    ('france_population_2024', ['france', 'population'], '2024',
     dict(any=['France', 'FRA'], all=['2024'], any2=['population', 'Population'])),
    ('germany_unemployment_2024', ['germany', 'unemployment'], '2024',
     dict(src=['ilostat'], all=['2024', 'Germany'])),
    ('china_gdp_2025', ['china', 'gdp'], '2025',
     dict(src=['imf', 'dbnomics'], all=['2025'], any=['CHN', 'China'], any2=['GDP', 'NGDP'])),
    ('japan_exports_2023', ['japan', 'exports'], '2023',
     dict(src=['uncomtrade'], all=['2023'], any=['JPN', 'Japan'])),
    ('india_life_expectancy_2021', ['india', 'life_expectancy'], '2021',
     dict(src=['who'], all=['2021'], any=['IND', 'India'])),
    ('usa_renewable_capacity', ['usa', 'renewable_electricity', 'capacity'], '',
     dict(src=['irena'], any=['USA', 'United States'])),
    ('india_mortality', ['india', 'mortality'], '',
     dict(src=['unicef'], any=['IND', 'India'])),
    ('germany_renewable_electricity', ['germany', 'renewable_electricity'], '',
     dict(src=['owid'], any=['Germany', 'DEU'])),
    ('china_electricity_production', ['china', 'electricity_production'], '',
     dict(src=['iea'], any=['China', 'CHN'])),
]

def build_queries(intents, langs):
    qs = []
    for intent, concepts, year, spec in intents:
        for lang in langs:
            q = ' '.join([LEXICON[c][lang] for c in concepts] + ([year] if year else []))
            qs.append(dict(intent=intent, lang=lang, query=q, spec=spec))
    return qs

def score(idx, queries, mode):
    rows, lat = [], []
    for item in queries:
        rel = set(relevant(idx, item['spec']))
        if mode == 'direct':
            res, l = idx.search(item['query'], 'fusion', 10)
            concepts, variants = [], [{'lang': item['lang'], 'query': item['query'], 'kind': 'original'}]
        elif mode == 'cell1':
            res, l, concepts, variants = g1.gateway_search(idx, item['query'], 10)
        else:
            res, l, concepts, variants = gateway_search(idx, item['query'], 10)
        lat.append(l)
        ids = [r['doc_id'] for r in res]
        hit5 = len(set(ids[:5]) & rel)
        hit10 = len(set(ids[:10]) & rel)
        rr = next((1 / i for i, x in enumerate(ids, 1) if x in rel), 0)
        rows.append(dict(intent=item['intent'], lang=item['lang'], query=item['query'],
                         detected_lang=detect_lang(item['query']),
                         concepts=concepts, variants=variants, relevant=len(rel),
                         recall5=round(hit5 / max(1, min(5, len(rel))), 4) if rel else None,
                         recall10=round(hit10 / max(1, min(10, len(rel))), 4) if rel else None,
                         precision5=round(hit5 / 5, 4), rr=round(rr, 4), top5=ids[:5],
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
    langs = sorted(set(r['lang'] for r in rows), key=lambda x: LANGS.index(x) if x in LANGS else 99)
    intents = sorted(set(r['intent'] for r in rows))
    return dict(overall=agg(rows),
                by_lang={lang: agg([r for r in rows if r['lang'] == lang]) for lang in langs},
                by_intent={i: agg([r for r in rows if r['intent'] == i]) for i in intents},
                latency_ms_avg=round(sum(lat) / len(lat), 3),
                latency_ms_max=round(max(lat), 3), rows=rows)

if __name__ == '__main__':
    idx = prepare(Index())
    sets = {
        'main13': build_queries(g1.INTENTS, LANGS),
        'main42_original': build_queries(g1.INTENTS, g1.LANGS),
        'blind13': build_queries(BLIND_INTENTS, LANGS),
    }
    result = dict(generated='2026-12-25', docs=len(idx.docs),
                  sources_with_entries=len(set(d['source'] for d in idx.docs)),
                  languages=LANGS, speaker_tier=SPEAKER_TIER,
                  lexicon_concepts=len(LEXICON), bonus_scale=BONUS_SCALE,
                  boundaries=dict(local_only=True, gw_connected=False,
                                  aladdin_delivered=False, perfect=False,
                                  all_languages=False,
                                  note='13 languages x 20 hand concepts on 384 local entries; '
                                       'no machine-translation service, no embedding (channel '
                                       'DEGRADED), tokenizer drops kana/hangul/cyrillic/arabic/'
                                       'devanagari, corpus mostly English; not all-language perfect'))
    for name, queries in sets.items():
        result[name] = {}
        for mode in ('direct', 'cell1', 'cell2'):
            s = score(idx, queries, mode)
            result[name][mode] = {k: v for k, v in s.items() if k != 'rows'}
            result[name][mode + '_rows'] = s['rows']
    json.dump(result, open(os.path.join(OUT, 'results.json'), 'w'), ensure_ascii=False, indent=2)
    for name in sets:
        print(name)
        for mode in ('direct', 'cell1', 'cell2'):
            m = result[name][mode]
            print(' ', mode, m['overall'], 'lat', m['latency_ms_avg'])
            print('   by_lang R5', {l: v['recall5'] for l, v in m['by_lang'].items()})
            print('   by_intent R5', {i: v['recall5'] for i, v in m['by_intent'].items()})
