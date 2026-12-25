#!/usr/bin/env python3
"""Meaning-engine multilingual translation-gateway retrieval, cell 7. Local only.

Cell 7 on top of cell 3 (13 languages):
1. Expand dictionary to Bengali (bn), Indonesian (id), Urdu (ur) -- the
   next speaker-population tier from the language-weights registry
   (bn 284M / id 252M / ur 246M, Ethnologue 2025 L1+L2 as registered in
   cell language-weights; construction weight tier 1). 16 languages total.
   Bengali script tokenizer + Urdu-vs-Arabic detection + Indonesian
   function-word detection.
2. Colloquial renewable / life-expectancy phrasings: solar / wind / clean
   electricity (zh 太阳能/风能/干净电 and bn/id/ur/en equivalents) ->
   renewable_electricity; zh 能活到多少岁 class -> life_expectancy, via
   bank terms + compositional groups (green incl. solar/wind/clean).
3. No-year freshness ranking: when the query asks no year, indicator docs
   get a freshness bonus from their true period field (date/time/year/
   time_period, not text-year noise like data_last_update), undated
   indicator docs (e.g. GeoNames population dump) get a penalty, so the
   latest dated observation ranks first instead of the oldest same-series
   entry. Year-asked queries are untouched.

No machine-translation service, no embedding (channel DEGRADED, never
impersonated), no gw/Aladdin. Dictionary terms are hand-curated seeds;
16 languages is not all languages.
"""
import json, os, re, sys, time
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
for _d in ('semantic-retrieval-baseline-20261225',
           'semantic-retrieval-multilingual-gateway-20261225',
           'semantic-retrieval-multilingual-gateway2-20261225',
           'semantic-retrieval-multilingual-gateway3-20261225'):
    sys.path.insert(0, os.path.join(BASE, _d))
import retrieval
from retrieval import Index, relevant, flatten
import multilingual_gateway as g1
import multilingual_gateway2 as g2
import multilingual_gateway3 as g3

NEW_LANGS = ['bn', 'id', 'ur']
LANGS7 = g2.LANGS + NEW_LANGS

# Canonical terms, bn/id/ur, all 20 concepts.
LEXICON7 = {
 'germany': {'bn': 'জার্মানি', 'id': 'Jerman', 'ur': 'جرمنی'},
 'china': {'bn': 'চীন', 'id': 'Tiongkok', 'ur': 'چین'},
 'japan': {'bn': 'জাপান', 'id': 'Jepang', 'ur': 'جاپان'},
 'alaska': {'bn': 'আলাস্কা', 'id': 'Alaska', 'ur': 'الاسکا'},
 'population': {'bn': 'জনসংখ্যা', 'id': 'jumlah penduduk', 'ur': 'آبادی'},
 'unemployment': {'bn': 'বেকারত্বের হার', 'id': 'tingkat pengangguran',
                  'ur': 'بے روزگاری کی شرح'},
 'life_expectancy': {'bn': 'প্রত্যাশিত আয়ু', 'id': 'harapan hidup',
                     'ur': 'متوقع عمر'},
 'earthquake': {'bn': 'ভূমিকম্প', 'id': 'gempa bumi', 'ur': 'زلزلہ'},
 'renewable_electricity': {'bn': 'নবায়নযোগ্য বিদ্যুৎ',
                           'id': 'listrik terbarukan',
                           'ur': 'قابل تجدید بجلی'},
 'exports': {'bn': 'রপ্তানি', 'id': 'ekspor', 'ur': 'برآمدات'},
 'india': {'bn': 'ভারত', 'id': 'India', 'ur': 'بھارت'},
 'usa': {'bn': 'মার্কিন যুক্তরাষ্ট্র', 'id': 'Amerika Serikat',
         'ur': 'ریاستہائے متحدہ امریکہ'},
 'france': {'bn': 'ফ্রান্স', 'id': 'Prancis', 'ur': 'فرانس'},
 'gdp': {'bn': 'মোট দেশজ উৎপাদন', 'id': 'produk domestik bruto',
         'ur': 'مجموعی ملکی پیداوار'},
 'inflation': {'bn': 'মুদ্রাস্ফীতি', 'id': 'inflasi', 'ur': 'افراط زر'},
 'mortality': {'bn': 'মৃত্যুহার', 'id': 'angka kematian',
               'ur': 'شرح اموات'},
 'capacity': {'bn': 'স্থাপিত ক্ষমতা', 'id': 'kapasitas terpasang',
              'ur': 'نصب شدہ صلاحیت'},
 'electricity_production': {'bn': 'বিদ্যুৎ উৎপাদন',
                            'id': 'produksi listrik',
                            'ur': 'بجلی کی پیداوار'},
 'dataset': {'bn': 'ডেটাসেট', 'id': 'kumpulan data', 'ur': 'ڈیٹا سیٹ'},
 'university': {'bn': 'বিশ্ববিদ্যালয়', 'id': 'universitas',
                'ur': 'یونیورسٹی'},
}

# Colloquial bank additions: bn/id/ur per concept + zh/en solar-wind-clean
# and zh life-age phrasings (cell-7 targets).
BANK7 = {
 'population': {
  'bn': ['কতজন মানুষ', 'কত লোক থাকে', 'মোট মানুষ'],
  'id': ['berapa penduduk', 'berapa orang tinggal', 'jumlah orang'],
  'ur': ['کتنے لوگ', 'کتنی آبادی', 'کل لوگ']},
 'unemployment': {
  'bn': ['কাজ নেই', 'চাকরি নেই', 'বেকার মানুষ', 'কর্মহীন'],
  'id': ['tidak punya pekerjaan', 'tanpa pekerjaan', 'pengangguran',
         'tidak bekerja'],
  'ur': ['نوکری نہیں', 'بے روزگار لوگ', 'کام نہیں', 'بے روزگار']},
 'renewable_electricity': {
  'zh': ['太阳能发电', '风能发电', '风力发电', '光伏发电', '干净电',
         '太阳能', '风能', '清洁能源'],
  'en': ['solar power', 'wind power', 'clean energy', 'solar electricity',
         'wind electricity'],
  'bn': ['সবুজ বিদ্যুৎ', 'পরিষ্কার বিদ্যুৎ', 'সৌর বিদ্যুৎ', 'বায়ু বিদ্যুৎ',
         'সৌরশক্তি'],
  'id': ['listrik hijau', 'listrik bersih', 'listrik tenaga surya',
         'energi angin', 'tenaga surya'],
  'ur': ['سبز بجلی', 'صاف بجلی', 'شمسی بجلی', 'ہوا سے بجلی', 'شمسی توانائی']},
 'life_expectancy': {
  'zh': ['能活到多少岁', '活到多少岁', '能活几岁', '寿数', '平均能活'],
  'en': ['how old do people get', 'age people live to'],
  'bn': ['কত বছর বাঁচে', 'গড়ে কতদিন বাঁচে', 'কত বয়স পর্যন্ত বাঁচে',
         'গড় আয়ু'],
  'id': ['berapa lama hidup', 'usia rata-rata', 'hidup sampai umur berapa',
         'umur rata-rata'],
  'ur': ['کتنے سال جیتے ہیں', 'اوسط عمر', 'کتنی عمر تک جیتے ہیں',
         'کتنے سال جیتے']},
 'germany': {'bn': ['জার্মান'], 'id': ['orang Jerman'], 'ur': ['جرمن لوگ']},
 'china': {'bn': ['চীনা'], 'id': ['orang Tiongkok', 'Cina'],
           'ur': ['چینی لوگ']},
 'japan': {'bn': ['জাপানি'], 'id': ['orang Jepang'], 'ur': ['جاپانی لوگ']},
 'india': {'bn': ['ভারতীয়'], 'id': ['orang India'], 'ur': ['بھارتی لوگ']},
 'usa': {'bn': ['আমেরিকা', 'আমেরিকান'], 'id': ['orang Amerika'],
         'ur': ['امریکہ', 'امریکی لوگ']},
 'france': {'bn': ['ফরাসি'], 'id': ['orang Prancis'],
            'ur': ['فرانسیسی لوگ']},
 'gdp': {'bn': ['অর্থনীতির আকার'], 'id': ['ukuran ekonomi'],
         'ur': ['معیشت کا حجم']},
 'exports': {'bn': ['বিদেশে বিক্রি'], 'id': ['dijual ke luar negeri',
             'penjualan ke luar negeri'], 'ur': ['بیرون ملک فروخت']},
 'mortality': {'bn': ['শিশু মৃত্যু', 'বাচ্চা মারা'],
               'id': ['anak meninggal', 'kematian anak'],
               'ur': ['بچوں کی موت', 'بچے مرتے']},
 'inflation': {'bn': ['দাম বাড়ছে', 'জিনিসপত্রের দাম'],
               'id': ['harga naik', 'barang makin mahal'],
               'ur': ['قیمتیں بڑھ رہی', 'مہنگائی']},
 'capacity': {'bn': ['কত ক্ষমতা বসানো'], 'id': ['berapa kapasitas'],
              'ur': ['کتنی صلاحیت نصب']},
 'electricity_production': {'bn': ['কত বিদ্যুৎ তৈরি'],
                            'id': ['berapa listrik dihasilkan'],
                            'ur': ['کتنی بجلی پیدا']},
 'earthquake': {'bn': ['মাটি কাঁপে'], 'id': ['tanah bergetar'],
                'ur': ['زمین ہلتی']},
 'dataset': {'bn': ['খোলা তথ্য'], 'id': ['data terbuka'],
             'ur': ['کھلا ڈیٹا']},
 'university': {'bn': ['উচ্চশিক্ষা'], 'id': ['pendidikan tinggi'],
                'ur': ['اعلیٰ تعلیم']},
}

# Compositional group additions (bn/id/ur + solar/wind/clean + life-age).
GROUPS7 = {
 'neg': ['নেই', 'tidak', 'tanpa', 'نہیں', 'بغیر'],
 'work': ['কাজ', 'চাকরি', 'pekerjaan', 'نوکری', 'کام'],
 'green': ['太阳', '风能', '风力', '光伏', '干净', 'solar', 'wind',
           'সবুজ', 'পরিষ্কার', 'সৌর', 'বায়ু', 'hijau', 'bersih', 'surya',
           'angin', 'سبز', 'صاف', 'شمسی'],
 'power': ['বিদ্যুৎ', 'listrik', 'بجلی'],
 'people': ['মানুষ', 'লোক', 'penduduk', 'orang', 'لوگ'],
 'count': ['কত', 'কতজন', 'berapa', 'کتنے', 'کتنی'],
 'live': ['寿', 'বাঁচে', 'বয়স', 'hidup', 'umur', 'جیتے', 'عمر'],
 'long': ['多少岁', '几岁', 'কত বছর', 'কতদিন', 'berapa lama',
          'sampai umur', 'کتنے سال', 'کتنی عمر'],
 'sell': ['বিক্রি', 'jual', 'terjual', 'فروخت', 'بیچ'],
 'abroad': ['বিদেশে', 'luar negeri', 'بیرون ملک'],
 'child': ['শিশু', 'বাচ্চা', 'anak', 'بچ'],
 'die': ['মৃত্যু', 'মারা', 'meninggal', 'kematian', 'موت', 'مر'],
 'price': ['দাম', 'harga', 'قیمتیں'],
 'rise': ['বাড়ছে', 'বাড়', 'naik', 'بڑھ'],
 'economy': ['অর্থনীতি', 'ekonomi', 'معیشت'],
 'size': ['আকার', 'ukuran', 'besar', 'حجم', 'بڑی'],
}

FUNC7 = {'id': ['berapa', 'penduduk', 'yang', 'dan', 'listrik', 'tanpa',
                'orang', 'tinggal', 'tidak', 'harga', 'naik', 'hidup',
                'umur', 'kerja', 'pekerjaan', 'kumpulan', 'gempa', 'tingkat',
                'pengangguran', 'terbarukan', 'ekspor', 'inflasi',
                'kematian', 'kapasitas', 'produksi', 'universitas',
                'jerman', 'tiongkok', 'jepang', 'prancis', 'harapan']}
# Urdu-specific letters / function words vs Arabic.
URDU_HINT = re.compile(r'[ٹڈڑےھہںۓ]|کتنے|کتنی|لوگ|بجلی|آبادی|نہیں|ہیں|کی شرح|بے روزگار')

_BN = re.compile(r'[\u0980-\u09ff]+')

def toks7(s):
    """Cell-3 tokenizer + Bengali script tokens."""
    out = g3_toks3_orig(s)
    out += _BN.findall(g3.fold(s))
    return out

g3_toks3_orig = g3.toks3

def match_concepts7(q):
    """Cell-3 matching with Bengali added to the script-substring branch."""
    terms = g3.ensure_grown()
    fq = ' ' + g3.fold(q) + ' '
    qtokens = toks7(q)
    qstems = [g3.stem(t) for t in qtokens]
    found = []
    script = re.compile(
        r'[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\u0980-\u09ff\uac00-\ud7a3]')
    for concept, per in terms.items():
        hit = None
        for lang, ts in per.items():
            for t in ts:
                ft = g3.fold(t)
                if not ft:
                    continue
                if g3._CJK.search(ft) or ' ' in ft or '-' in ft \
                        or script.search(ft):
                    if ft in fq or ft.replace('-', ' ') in fq:
                        hit = (concept, lang, t)
                        break
                elif any(s == g3.stem(ft)
                         or (len(ft) >= 4 and tok.startswith(ft))
                         for s, tok in zip(qstems, qtokens)):
                    hit = (concept, lang, t)
                    break
            if hit:
                break
        if hit:
            found.append(hit)
    have = {c for c, _, _ in found}
    for concept, groups in g3.PATTERNS:
        if concept in have:
            continue
        # people+count must not steal an indicator question
        # (e.g. zh 日本人能活到多少岁 is life expectancy, not population)
        if concept == 'population' and have & (g2.INDICATOR - {'population'}):
            continue
        if all(g3._group_hit(g3.GROUPS[g], fq, qtokens) for g in groups):
            found.append((concept, 'pattern', '+'.join(groups)))
            have.add(concept)
    if 'population' not in have and have & g2.ENTITY_CONCEPTS \
            and not (have & g2.INDICATOR):
        if g3._group_hit(g3.GROUPS['people'], fq, qtokens):
            found.append(('population', 'pattern', 'people+entity'))
    return found

def detect_lang7(q):
    if re.search(r'[\u0980-\u09ff]', q):
        return 'bn'
    if re.search(r'[\u0600-\u06ff]', q):
        return 'ur' if URDU_HINT.search(q) else 'ar'
    lang = g3_detect_orig(q)
    if lang == 'en':
        qt = set(toks7(q))
        if sum(1 for w in FUNC7['id'] if w in qt) >= 1 and \
                any(w in qt for w in ('berapa', 'penduduk', 'listrik',
                                      'pengangguran', 'pekerjaan',
                                      'kumpulan', 'gempa', 'jerman',
                                      'tiongkok', 'jepang', 'prancis')):
            return 'id'
    return lang

g3_detect_orig = g3.detect_lang3

# ------------------------------------------------------- freshness ranking --
_PERIOD_KEYS = ('date', 'time', 'year', 'time_period', 'period', 'ref_year',
                'obs_time', 'reference_period')
NOW_YEAR = 2026
FRESH_COEF = 0.018      # bonus at current year, decays over 12 years
UNDATED_PENALTY = 0.006

def doc_period(d):
    """True observation period from period fields only (not text years:
    data_last_update / citation years are not the observation period)."""
    years = []
    for k, v in flatten(d['entry']):
        leaf = k.rsplit('.', 1)[-1].lower()
        if leaf in _PERIOD_KEYS:
            for y in re.findall(r'(?:19|20)\d\d', str(v)):
                y = int(y)
                if 1900 <= y <= NOW_YEAR:
                    years.append(y)
    return max(years) if years else None

_orig_struct_bonus = g2.struct_bonus

def struct_bonus7(d, concepts, years):
    b, reasons = _orig_struct_bonus(d, concepts, years)
    if not years and set(concepts) & g2.INDICATOR:
        # only docs actually matching an indicator concept structurally;
        # fresh-but-irrelevant docs must not be boosted.
        entry_keys = {k.rsplit('.', 1)[-1].lower() for k, _ in flatten(d['entry'])}
        if any(g2.concept_struct_match(d, c)[1] or c in entry_keys
               for c in set(concepts) & g2.INDICATOR):
            p = doc_period(d)
            if p is not None:
                recency = max(0.0, 1.0 - (NOW_YEAR - p) / 12.0)
                b += FRESH_COEF * recency
                reasons = reasons + [f'freshness_period_{p}']
            else:
                b -= UNDATED_PENALTY
                reasons = reasons + ['undated_freshness_penalty']
    return b, reasons

_EXTENDED = False

def extend():
    global _EXTENDED
    if _EXTENDED:
        return
    _EXTENDED = True
    for concept, per in LEXICON7.items():
        g2.LEXICON.setdefault(concept, {}).update(per)
    for concept, per in BANK7.items():
        for lang, ts in per.items():
            bucket = g3.BANK.setdefault(concept, {}).setdefault(lang, [])
            for t in ts:
                if t not in bucket:
                    bucket.append(t)
    for group, words in GROUPS7.items():
        for w in words:
            if w not in g3.GROUPS[group]:
                g3.GROUPS[group].append(w)
    g2.LANGS = LANGS7
    g3.LANGS = LANGS7
    for lang in NEW_LANGS:
        g2.SPEAKER_TIER[lang] = 1  # bn/id/ur: top speaker-population tier
    g2.NON_LATIN = tuple(g2.NON_LATIN) + ('bn', 'ur')
    g3.FUNC.update(FUNC7)

def build_index_cell7():
    extend()
    retrieval.toks = toks7
    g3.toks3 = toks7
    idx = g2.prepare(Index())
    _orig_search = idx.search
    def _search7(q, mode='fusion', k=10):
        # Translated baseline variants carry the year token; in plain BM25
        # a bare year matches every doc of that year and crowds out the
        # concept docs (more languages = more year-only variants). Year is
        # handled by the structured tier/bonus, so strip it here.
        if mode == 'baseline':
            q = re.sub(r'\b(?:19|20)\d\d\b', ' ', q)
        return _orig_search(q, mode, k)
    idx.search = _search7
    g3.ensure_grown(idx)
    g2.match_concepts = match_concepts7
    g2.detect_lang = detect_lang7
    g3.detect_lang3 = detect_lang7
    g2.struct_bonus = struct_bonus7
    return idx

def gateway_search7(idx, q, k=10):
    return g2.gateway_search(idx, q, k)

def score7(idx, queries):
    return g2.score(idx, queries, 'cell2')

def freshness_cases(idx, queries):
    """No-year queries: rank of latest-dated relevant vs undated relevant."""
    by_id = {d['doc_id']: d for d in idx.docs}
    rows = []
    for item in queries:
        rel = set(relevant(idx, item['spec']))
        res, lat, concepts, variants = gateway_search7(idx, item['query'], 10)
        ids = [r['doc_id'] for r in res]
        rel_periods = {i: doc_period(by_id[i]) for i in rel}
        dated = [p for p in rel_periods.values() if p is not None]
        latest = max(dated) if dated else None
        top_rel = next((i for i in ids if i in rel), None)
        undated_rel_ranks = [n + 1 for n, i in enumerate(ids)
                             if i in rel and rel_periods[i] is None]
        dated_latest_ranks = [n + 1 for n, i in enumerate(ids)
                              if i in rel and rel_periods[i] == latest]
        rows.append(dict(
            intent=item['intent'], lang=item['lang'], query=item['query'],
            concepts=concepts, relevant=len(rel), latest_period=latest,
            top_relevant=top_rel,
            top_relevant_period=rel_periods.get(top_rel) if top_rel else None,
            top_is_latest_dated=bool(top_rel and latest is not None
                                     and rel_periods.get(top_rel) == latest),
            undated_relevant_ranks=undated_rel_ranks,
            latest_dated_ranks=dated_latest_ranks,
            top5=[dict(doc_id=i, period=doc_period(by_id[i]),
                       source=by_id[i]['source']) for i in ids[:5]]))
    return rows
