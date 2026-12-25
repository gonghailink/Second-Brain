#!/usr/bin/env python3
"""Meaning-engine multilingual translation-gateway retrieval, cell 3. Local only.

Cell 2 natural-paraphrase blind set scored Recall@5 0.4904: colloquial
phrasings (green power / people without a job / how many residents / how
long do people live) never triggered the indicator concept, inflected
entity forms (Russian cases, demonyms) missed, and the tokenizer dropped
kana/hangul/cyrillic/arabic/devanagari and split accented Latin words.

Cell 3 fixes, all local, no machine-translation service, no embedding
(channel DEGRADED, never impersonated):
1. Multilingual tokenizer: diacritic folding, full-script word tokens
   (Latin/Cyrillic/Arabic/Devanagari/Hangul), CJK+kana unigrams+bigrams.
2. Dictionary auto-growth: a colloquial synonym bank merged automatically
   with conflict checks, morphological stem matching for inflected forms,
   and corpus-mined candidate terms activated only under a precision guard.
   Every grown term carries provenance in the growth log.
3. Compositional paraphrase patterns: negation+work -> unemployment,
   green+power -> renewable electricity, people/residents -> population,
   live/long/age -> life expectancy, etc., across all 13 languages, so
   unseen combinations of known parts still trigger the concept.
4. Language detection by script + function words + diacritic hints.
"""
import collections, json, os, re, sys, time, unicodedata
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
for _d in ('semantic-retrieval-baseline-20261225',
           'semantic-retrieval-multilingual-gateway-20261225',
           'semantic-retrieval-multilingual-gateway2-20261225'):
    sys.path.insert(0, os.path.join(BASE, _d))
import retrieval
from retrieval import Index, relevant
import multilingual_gateway as g1
import multilingual_gateway2 as g2

LANGS = g2.LANGS

# ---------------------------------------------------------------- folding --
def fold(s):
    # Strip only Latin/Greek/Cyrillic combining diacritics (U+0300-036F):
    # blanket combining-strip would break Devanagari vowel signs, and NFKD
    # decomposes Hangul syllables into jamo, so recompose with NFC after.
    s = unicodedata.normalize('NFKD', str(s)).lower()
    s = ''.join(c for c in s if not (0x300 <= ord(c) <= 0x36f))
    s = unicodedata.normalize('NFC', s)
    return (s.replace('ß', 'ss').replace('æ', 'ae').replace('œ', 'oe')
             .replace('ё', 'е').replace('ـ', ''))

# ------------------------------------------------------------- tokenizer --
_WORD = re.compile(
    r'[a-z0-9]+(?:[.\-/][a-z0-9]+)*'
    r'|[\u0400-\u04ff]+'          # cyrillic
    r'|[\u0600-\u06ff]+'          # arabic
    r'|[\u0900-\u097f]+'          # devanagari (incl. combining marks range)
    r'|[\uac00-\ud7a3]+'          # hangul syllables
    r'|[\u4e00-\u9fff\u3040-\u30ff]')  # CJK / kana single chars
_CJK = re.compile(r'[\u4e00-\u9fff\u3040-\u30ff]')

def toks3(s):
    """Full-script tokenizer: folded word tokens + CJK/kana bigrams."""
    f = fold(s)
    out = _WORD.findall(f)
    chars = _CJK.findall(f)
    # bigrams only for adjacent CJK/kana runs in the folded string
    for run in re.findall(r'[\u4e00-\u9fff\u3040-\u30ff]{2,}', f):
        out += [run[i:i + 2] for i in range(len(run) - 1)]
    return out

# ------------------------------------------------------------ stem-lite --
_SUFFIXES = sorted([
    'ungen', 'heiten', 'keiten', 'ischen', 'ischem', 'ischer', 'isches',
    'ing', 'edly', 'edly', 'ness', 'ment', 'tion', 'sion', 'ally',
    'ern', 'en', 'er', 'es', 'e', 's', 'n', 't',
    'ées', 'ée', 'és', 'é', 'ées', 'aux', 'eaux',
    'ando', 'iendo', 'ados', 'adas', 'ado', 'ada', 'os', 'as', 'o', 'a',
    'ando', 'endo', 'ados', 'adas', 'ado', 'ada', 'ões', 'ão',
    'heden', 'ingen', 'ende', 'en', 'e',
    'ого', 'его', 'ому', 'ему', 'ым', 'ом', 'ей', 'ой', 'ов', 'ев',
    'ам', 'ям', 'ах', 'ях', 'у', 'ю', 'а', 'я', 'е', 'и', 'ы', 'й',
    'ال', 'ات', 'ون', 'ين', 'ة', 'ه', 'ي',
], key=len, reverse=True)

def stem(tok):
    t = fold(tok)
    if len(t) <= 4 or _CJK.search(t):
        return t
    for suf in _SUFFIXES:
        if t.endswith(suf) and len(t) - len(suf) >= 4:
            return t[:-len(suf)]
    return t

# ------------------------------------------------- colloquial synonym bank --
# concept -> lang -> colloquial / paraphrase terms. This is the seed bank the
# auto-growth merger consumes; provenance is logged per term.
BANK = {
 'population': {
  'zh': ['有多少人', '人口数', '居民数', '住着多少人', '总人数'],
  'en': ['how many people', 'residents', 'inhabitants', 'headcount'],
  'de': ['einwohner', 'bewohner', 'wie viele menschen'],
  'fr': ['habitants', 'residents', "combien d'habitants"],
  'ja': ['住民数', '住んでいる人', '何人'],
  'ko': ['주민 수', '주민수', '몇 명'],
  'es': ['habitantes', 'cuanta gente', 'cuántos habitantes'],
  'it': ['abitanti', 'quanta gente'],
  'nl': ['inwoners', 'hoeveel mensen'],
  'pt': ['habitantes', 'quantas pessoas'],
  'ru': ['жителей', 'жители', 'сколько людей', 'населения'],
  'ar': ['عدد سكان', 'سكان', 'كم عدد'],
  'hi': ['कितने लोग', 'लोग रहते', 'आबादी']},
 'unemployment': {
  'zh': ['没工作', '没有工作', '找不到工作', '失业的人', '无业'],
  'en': ['without a job', 'no job', 'jobless', 'out of work', 'not working'],
  'de': ['ohne arbeit', 'arbeitslos', 'keine arbeit', 'ohne job'],
  'fr': ['sans-emploi', 'sans emploi', 'au chomage', 'sans travail'],
  'ja': ['仕事がない', '仕事のない', '失業'],
  'ko': ['일자리가 없는', '일자리 없는', '실업', '직장이 없는'],
  'es': ['sin trabajo', 'sin empleo', 'parados', 'desempleados'],
  'it': ['senza lavoro', 'disoccupati', 'senza impiego'],
  'nl': ['zonder werk', 'werkloos', 'geen werk', 'zonder baan'],
  'pt': ['sem trabalho', 'sem emprego', 'desempregados'],
  'ru': ['без работы', 'безработные', 'нет работы'],
  'ar': ['العاطلين', 'بدون عمل', 'بلا عمل'],
  'hi': ['बिना नौकरी', 'बेरोजगार', 'नौकरी नहीं']},
 'renewable_electricity': {
  'zh': ['绿电', '绿色电力', '清洁电力', '新能源发电', '风电光伏'],
  'en': ['green power', 'green electricity', 'clean power', 'clean electricity', 'eco power'],
  'de': ['okostrom', 'gruner strom', 'sauberer strom'],
  'fr': ['electricite verte', 'energie verte', 'electricite propre'],
  'ja': ['グリーン電力', '緑の電力', 'クリーン電力'],
  'ko': ['녹색 전력', '녹색 전기', '친환경 전력'],
  'es': ['energia verde', 'electricidad verde', 'energia limpia'],
  'it': ['energia verde', 'elettricita verde', 'energia pulita'],
  'nl': ['groene stroom', 'groene energie', 'schone stroom'],
  'pt': ['energia verde', 'eletricidade verde', 'energia limpa'],
  'ru': ['зеленая электроэнергия', 'зелёной электроэнергии', 'чистая электроэнергия'],
  'ar': ['الكهرباء الخضراء', 'الطاقة الخضراء', 'الكهرباء النظيفة'],
  'hi': ['हरित बिजली', 'हरी बिजली', 'स्वच्छ बिजली']},
 'life_expectancy': {
  'zh': ['能活多久', '平均寿命', '活到几岁', '人均寿命'],
  'en': ['how long do people live', 'how long people live', 'average lifespan', 'live on average'],
  'de': ['wie lange leben', 'lebensdauer', 'durchschnittlich alt'],
  'fr': ['combien de temps vivent', 'duree de vie', 'vivent en moyenne'],
  'ja': ['何歳まで生きる', '平均寿命', 'どれくらい生きる'],
  'ko': ['몇 살까지 사나요', '평균 수명', '얼마나 사나요'],
  'es': ['cuanto viven', 'cuántos años viven', 'anos de vida'],
  'it': ['quanto vivono', 'anni di vita', 'vivono in media'],
  'nl': ['hoe lang leven', 'levensduur', 'hoe oud worden'],
  'pt': ['quanto vivem', 'anos de vida', 'vivem em media'],
  'ru': ['сколько живут', 'продолжительность', 'как долго живут'],
  'ar': ['كم يعيش', 'متوسط العمر', 'كم سنة يعيش'],
  'hi': ['कितने साल जीते', 'औसत उम्र', 'कितना जीते']},
 'germany': {'ru': ['германии', 'германию', 'немцы', 'немецкий'],
             'zh': ['德国人'], 'en': ['germans', 'german'],
             'de': ['deutschen', 'deutsche'], 'fr': ['allemands', 'allemand'],
             'ja': ['ドイツ人'], 'ko': ['독일인'], 'es': ['alemanes', 'aleman'],
             'it': ['tedeschi', 'tedesco'], 'nl': ['duitsers', 'duits'],
             'pt': ['alemaes', 'alemao'], 'ar': ['الألمان', 'المانيا'],
             'hi': ['जर्मन']},
 'china': {'ru': ['китае', 'китая', 'китайцы', 'китайский'],
           'zh': ['中国人'], 'en': ['chinese'], 'de': ['chinesen', 'chinesisch'],
           'fr': ['chinois', 'chinoise'], 'ja': ['中国人'], 'ko': ['중국인'],
           'es': ['chinos', 'chino'], 'it': ['cinesi', 'cinese'],
           'nl': ['chinezen', 'chinees'], 'pt': ['chineses', 'chines'],
           'ar': ['الصينيون', 'الصينيين'], 'hi': ['चीनी']},
 'japan': {'ru': ['японцы', 'японии', 'японский'],
           'zh': ['日本人'], 'en': ['japanese'], 'de': ['japaner', 'japanisch'],
           'fr': ['japonais', 'japonaise'], 'ja': ['日本人'], 'ko': ['일본인'],
           'es': ['japoneses', 'japones'], 'it': ['giapponesi', 'giapponese'],
           'nl': ['japanners', 'japans'], 'pt': ['japoneses', 'japones'],
           'ar': ['اليابانيون', 'اليابانيين'], 'hi': ['जापानी']},
 'india': {'ru': ['индии', 'индийцы'], 'zh': ['印度人'], 'en': ['indians', 'indian'],
           'de': ['inder', 'indisch'], 'fr': ['indiens', 'indien'],
           'ja': ['インド人'], 'ko': ['인도인'], 'es': ['indios', 'indio'],
           'it': ['indiani', 'indiano'], 'nl': ['indiers', 'indiaas'],
           'pt': ['indianos', 'indiano'], 'ar': ['الهنود', 'الهند'],
           'hi': ['भारतीय']},
 'france': {'ru': ['франции', 'французы'], 'zh': ['法国人'], 'en': ['french'],
            'de': ['franzosen', 'franzosisch'], 'fr': ['francais', 'francaise'],
            'ja': ['フランス人'], 'ko': ['프랑스인'], 'es': ['franceses', 'frances'],
            'it': ['francesi', 'francese'], 'nl': ['fransen', 'frans'],
            'pt': ['franceses', 'frances'], 'ar': ['الفرنسيون'], 'hi': ['फ्रांसीसी']},
 'usa': {'ru': ['сша', 'америки', 'американцы'], 'zh': ['美国人', '美利坚'],
         'en': ['americans', 'america'], 'de': ['amerikaner', 'amerika'],
         'fr': ['americains', 'amerique'], 'ja': ['アメリカ人'], 'ko': ['미국인'],
         'es': ['estadounidenses', 'america'], 'it': ['americani', 'america'],
         'nl': ['amerikanen', 'amerika'], 'pt': ['americanos', 'america'],
         'ar': ['الأمريكيون', 'أمريكا'], 'hi': ['अमेरिकी']},
 'gdp': {
  'zh': ['经济规模', '经济总量', '一年创造多少', '经济体量'],
  'en': ['economy size', 'size of the economy', 'economic output', 'how big is the economy'],
  'de': ['wirtschaftsleistung', 'grosse der wirtschaft', 'wirtschaftsoutput'],
  'fr': ['taille de l economie', 'production economique', 'richesse produite'],
  'ja': ['経済規模', '経済の大きさ'], 'ko': ['경제 규모', '경제 크기'],
  'es': ['tamano de la economia', 'produccion economica'],
  'it': ['dimensione dell economia', 'produzione economica'],
  'nl': ['omvang van de economie', 'economische productie'],
  'pt': ['tamanho da economia', 'producao economica'],
  'ru': ['размер экономики', 'объем экономики', 'экономический выпуск'],
  'ar': ['حجم الاقتصاد', 'الناتج الاقتصادي'],
  'hi': ['अर्थव्यवस्था का आकार', 'आर्थिक उत्पादन']},
 'exports': {
  'zh': ['卖到国外', '对外销售', '出口额', '卖给外国'],
  'en': ['sold abroad', 'sell abroad', 'sales abroad', 'shipments abroad'],
  'de': ['ins ausland verkauft', 'auslandsverkaufe', 'exporte'],
  'fr': ['vendu a l etranger', 'ventes a l etranger'],
  'ja': ['海外へ売', '外国への販売', '輸出額'],
  'ko': ['해외 판매', '외국에 판매', '수출액'],
  'es': ['vendido al extranjero', 'ventas al exterior'],
  'it': ['venduto all estero', 'vendite all estero'],
  'nl': ['verkocht aan het buitenland', 'export'],
  'pt': ['vendido ao exterior', 'vendas ao exterior'],
  'ru': ['продано за границу', 'продажи за рубеж', 'экспорта'],
  'ar': ['المبيعات للخارج', 'بيع للخارج', 'الصادرات'],
  'hi': ['विदेश में बेचा', 'विदेश बिक्री', 'निर्यात']},
 'mortality': {
  'zh': ['夭折', '小孩死亡', '儿童死亡', '活不过五岁'],
  'en': ['children die', 'child deaths', 'kids die', 'under five deaths'],
  'de': ['kinder sterben', 'kindertod', 'kindersterblichkeit'],
  'fr': ['enfants meurent', 'deces d enfants', 'mortalite infantile'],
  'ja': ['子供が死ぬ', '乳児死亡', '子どもの死亡'],
  'ko': ['아이 사망', '아동 사망', '어린이 사망'],
  'es': ['ninos mueren', 'muertes de ninos', 'mortalidad infantil'],
  'it': ['bambini muoiono', 'morti infantili'],
  'nl': ['kinderen sterven', 'kindersterfte'],
  'pt': ['criancas morrem', 'mortes infantis'],
  'ru': ['дети умирают', 'детская смертность', 'смертность детей'],
  'ar': ['وفاة الأطفال', 'يموت الأطفال', 'وفيات الأطفال'],
  'hi': ['बच्चों की मृत्यु', 'बच्चे मरते', 'शिशु मृत्यु']},
 'inflation': {
  'zh': ['物价上涨', '东西变贵', '价格涨了多少'],
  'en': ['prices rising', 'things getting expensive', 'price rises'],
  'de': ['preise steigen', 'teuerung', 'preissteigerung'],
  'fr': ['prix augmentent', 'hausse des prix', 'vie chere'],
  'ja': ['物価上昇', '値上がり'], 'ko': ['물가 상승', '가격 상승'],
  'es': ['precios suben', 'subida de precios'],
  'it': ['prezzi salgono', 'aumento dei prezzi'],
  'nl': ['prijzen stijgen', 'prijsstijging'],
  'pt': ['precos sobem', 'alta dos precos'],
  'ru': ['цены растут', 'рост цен', 'подорожание'],
  'ar': ['ارتفاع الأسعار', 'الأسعار ترتفع'],
  'hi': ['कीमतें बढ़', 'महंगाई', 'दाम बढ़']},
 'capacity': {
  'zh': ['装了多少', '总装机', '发电能力'],
  'en': ['how much installed', 'generation capacity', 'power capacity'],
  'de': ['installierte leistung', 'kraftwerksleistung'],
  'fr': ['puissance installee', 'capacite de production electrique'],
  'ja': ['発電能力', '総設備'], 'ko': ['발전 용량', '설비 용량'],
  'es': ['capacidad de generacion', 'potencia instalada'],
  'it': ['capacita di generazione', 'potenza installata'],
  'nl': ['opwekkingscapaciteit', 'vermogen'],
  'pt': ['capacidade de geracao', 'potencia instalada'],
  'ru': ['генерирующая мощность', 'мощность электростанций'],
  'ar': ['قدرة التوليد', 'القدرة المركبة'],
  'hi': ['उत्पादन क्षमता', 'स्थापित क्षमता']},
 'electricity_production': {
  'zh': ['发了多少电', '发电多少', '产电量'],
  'en': ['power generated', 'electricity generated', 'how much power produced'],
  'de': ['strom erzeugt', 'erzeugter strom'],
  'fr': ['electricite produite', 'production electrique'],
  'ja': ['発電した量', '電気の生産'], 'ko': ['발전량', '전기 생산'],
  'es': ['electricidad generada', 'generacion electrica'],
  'it': ['elettricita generata', 'generazione elettrica'],
  'nl': ['opgewekte stroom', 'stroomopwekking'],
  'pt': ['eletricidade gerada', 'geracao eletrica'],
  'ru': ['выработка электроэнергии', 'произведено электроэнергии'],
  'ar': ['الكهرباء المنتجة', 'توليد الكهرباء'],
  'hi': ['बिजली पैदा', 'बिजली उत्पादन']},
 'earthquake': {
  'zh': ['地动', '地面摇晃', '震级'], 'en': ['ground shaking', 'quake', 'tremor'],
  'de': ['erdbeben', 'beben'], 'fr': ['seisme', 'tremblement de terre'],
  'ja': ['地震', '揺れ'], 'ko': ['지진', '흔들림'],
  'es': ['sismo', 'temblor'], 'it': ['sisma', 'scossa'],
  'nl': ['aardbeving', 'beving'], 'pt': ['sismo', 'tremor de terra'],
  'ru': ['землетрясение', 'толчки'], 'ar': ['زلزال', 'هزة أرضية'],
  'hi': ['भूकंप', 'झटके']},
 'dataset': {
  'zh': ['数据表', '开放数据'], 'en': ['data table', 'open data', 'data collection'],
  'de': ['datensatz', 'offene daten'], 'fr': ['donnees ouvertes', 'base de donnees'],
  'ja': ['データ集', 'オープンデータ'], 'ko': ['데이터 모음', '공공데이터'],
  'es': ['datos abiertos', 'base de datos'], 'it': ['dati aperti', 'banca dati'],
  'nl': ['open data', 'gegevensverzameling'], 'pt': ['dados abertos', 'base de dados'],
  'ru': ['открытые данные', 'набор данных'], 'ar': ['البيانات المفتوحة', 'قاعدة بيانات'],
  'hi': ['डेटा संग्रह', 'खुला डेटा']},
 'university': {
  'zh': ['高校', '学院'], 'en': ['college', 'higher education'],
  'de': ['hochschule', 'uni'], 'fr': ['faculte', 'enseignement superieur'],
  'ja': ['大学', '高等教育'], 'ko': ['대학', '고등교육'],
  'es': ['universidad', 'educacion superior'], 'it': ['ateneo', 'istruzione superiore'],
  'nl': ['hogeschool', 'hoger onderwijs'], 'pt': ['faculdade', 'ensino superior'],
  'ru': ['вуз', 'высшее образование'], 'ar': ['الجامعة', 'التعليم العالي'],
  'hi': ['विश्वविद्यालय', 'उच्च शिक्षा']},
}

# ------------------------------------------- compositional paraphrase rules --
# Word groups across languages; a concept fires when one word from each
# required group appears, so unseen combinations still trigger.
GROUPS = {
 'neg': ['没', '无', 'without', 'no', 'ohne', 'keine', 'sans', 'sin', 'senza',
         'zonder', 'geen', 'sem', 'без', 'нет', 'ない', '없는', '없',
         'بدون', 'بلا', 'बिना', 'नहीं'],
 'work': ['工作', 'job', 'work', 'arbeit', 'emploi', 'travail', '仕事',
          '일자리', '직장', 'trabajo', 'empleo', 'lavoro', 'werk', 'baan',
          'trabalho', 'работ', 'عمل', 'नौकरी', 'काम'],
 'green': ['绿', 'green', 'clean', 'eco', 'oko', 'verte', 'vert', 'グリーン',
           '녹색', '친환경', 'verde', 'limpia', 'pulita', 'groene', 'schone',
           'limpa', 'зелен', 'чист', 'الخضراء', 'النظيفة', 'हरित', 'हरी', 'स्वच्छ'],
 'power': ['电', 'power', 'electricity', 'strom', 'electricite', 'energie',
           '電力', '電気', '전력', '전기', 'energia', 'electricidad',
           'elettricita', 'stroom', 'eletricidade', 'электроэнерг', 'الكهرباء',
           'الطاقة', 'बिजली'],
 'people': ['人', 'people', 'einwohner', 'bewohner', 'habitants', 'residents',
            '住民', '주민', 'habitantes', 'abitanti', 'inwoners', 'жител',
            'سكان', 'लोग', 'आबादी', 'menschen', 'gente', 'pessoas', 'людей'],
 'count': ['多少', 'how many', 'wie viele', 'combien', '何人', '몇', 'cuantos',
           'quanti', 'hoeveel', 'quantos', 'сколько', 'كم', 'कितने', 'عدد'],
 'live': ['活', 'live', 'leben', 'vivent', '生き', '살', 'viven', 'vivono',
          'leven', 'vivem', 'живут', 'жизни', 'يعيش', 'जीते', 'उम्र'],
 'long': ['多久', 'how long', 'wie lange', 'combien de temps', '何歳', '몇 살',
          'cuanto', 'quanto', 'hoe lang', 'сколько', 'كم', 'कितने साल', '平均'],
 'sell': ['卖', 'sold', 'sell', 'verkauft', 'vendu', '売', '판매', 'vendido',
          'venduto', 'verkocht', 'продано', 'بيع', 'बेचा'],
 'abroad': ['国外', 'abroad', 'ausland', 'etranger', '海外', '外国', '해외',
            'extranjero', 'exterior', 'estero', 'buitenland', 'границ',
            'рубеж', 'للخارج', 'विदेश'],
 'child': ['小孩', '儿童', 'child', 'children', 'kinder', 'enfants', '子供',
           '子ども', '아이', '아동', 'ninos', 'bambini', 'kinderen',
           'criancas', 'дети', 'الأطفال', 'बच्च'],
 'die': ['死', 'die', 'deaths', 'sterben', 'meurent', 'deces', '死亡', '사망',
         'mueren', 'muoiono', 'sterven', 'morrem', 'умирают', 'وفاة', 'मृत्यु'],
 'price': ['物价', '价格', 'prices', 'preise', 'prix', '物価', '물가', 'precios',
           'prezzi', 'prijzen', 'precos', 'цены', 'الأسعار', 'कीमत'],
 'rise': ['上涨', 'rising', 'steigen', 'augmentent', '上昇', '상승', 'suben',
          'salgono', 'stijgen', 'sobem', 'растут', 'ارتفاع', 'बढ़'],
 'economy': ['经济', 'economy', 'economic', 'wirtschaft', 'economie', '経済',
             '경제', 'economia', 'economie', 'экономик', 'الاقتصاد', 'अर्थव्यवस्था'],
 'size': ['规模', '总量', 'size', 'big', 'grosse', 'taille', '規模', '규모',
          'tamano', 'dimensione', 'omvang', 'tamanho', 'размер', 'حجم', 'आकार'],
}
PATTERNS = [
 ('unemployment', ['neg', 'work']),
 ('renewable_electricity', ['green', 'power']),
 ('population', ['people', 'count']),
 ('life_expectancy', ['live', 'long']),
 ('exports', ['sell', 'abroad']),
 ('mortality', ['child', 'die']),
 ('inflation', ['price', 'rise']),
 ('gdp', ['economy', 'size']),
]

def _group_hit(words, fq, qtokens):
    for w in words:
        fw = fold(w)
        if _CJK.search(fw) or ' ' in fw:
            if fw in fq:
                return True
        elif any(t == fw or stem(t) == stem(fw) or t.startswith(fw) for t in qtokens):
            return True
    return False

# ------------------------------------------------------- dictionary growth --
def grow_lexicon(idx=None):
    """Auto-grow the concept dictionary; returns (terms, growth_log).

    Sources: canonical lexicon (cell1+2), colloquial synonym bank,
    corpus-mined English title terms under a precision guard.
    Conflict rule: a term that is another concept's canonical term is not
    re-assigned; multi-concept bank terms are logged, not silently merged.
    """
    terms = {c: {l: [t] for l, t in per.items()} for c, per in g2.LEXICON.items()}
    before = sum(len(v) for per in terms.values() for v in per.values())
    canonical = {}
    for c, per in g2.LEXICON.items():
        for l, t in per.items():
            canonical.setdefault(fold(t), set()).add(c)
    log = {'before_terms': before, 'bank_added': 0, 'corpus_mined_added': 0,
           'conflicts_skipped': [], 'multi_concept_terms': [],
           'per_concept': {}}
    owner = {}
    for concept, per in BANK.items():
        added = 0
        for lang, ts in per.items():
            for t in ts:
                ft = fold(t)
                if ft in canonical and concept not in canonical[ft]:
                    log['conflicts_skipped'].append([concept, lang, t])
                    continue
                if ft in owner and owner[ft] != concept:
                    log['multi_concept_terms'].append([t, owner[ft], concept])
                owner.setdefault(ft, concept)
                bucket = terms.setdefault(concept, {}).setdefault(lang, [])
                if t not in bucket:
                    bucket.append(t)
                    added += 1
        log['per_concept'][concept] = added
        log['bank_added'] += added
    if idx is not None:
        # Corpus mining: English title tokens that appear almost only in
        # docs matching the concept's structured facet.
        g2.prepare(idx)
        stop = {'the', 'and', 'for', 'with', 'from', 'total', 'share', 'rate',
                'percent', 'per', 'year', 'annual', 'index', 'value', 'data'}
        for concept in g2.FACETS:
            docs = [d for d in idx.docs if g2.concept_struct_match(d, concept)[1]]
            if len(docs) < 2:
                continue
            cand = collections.Counter()
            for d in docs:
                for t in set(toks3(d['title'])):
                    if len(t) >= 5 and t.isalpha() and t not in stop:
                        cand[t] += 1
            for t, n in cand.items():
                if n < 2:
                    continue
                total = sum(1 for d in idx.docs if t in toks3(d['title']))
                precision = n / max(1, total)
                # activation guard: near-perfect precision AND covers most
                # of the concept's docs, else it stays a logged candidate
                if precision >= 0.95 and n >= 0.6 * len(docs) \
                        and fold(t) not in canonical:
                    bucket = terms.setdefault(concept, {}).setdefault('en', [])
                    if t not in bucket:
                        bucket.append(t)
                        log['corpus_mined_added'] += 1
                        log.setdefault('corpus_mined', []).append(
                            [concept, t, n, round(precision, 3)])
    log['after_terms'] = sum(len(v) for per in terms.values() for v in per.values())
    log['concepts'] = len(terms)
    log['languages'] = sorted(set(l for per in terms.values() for l in per))
    return terms, log

GROWN, GROWTH_LOG = None, None

def ensure_grown(idx=None):
    global GROWN, GROWTH_LOG
    if GROWN is None:
        GROWN, GROWTH_LOG = grow_lexicon(idx)
    return GROWN

# ------------------------------------------------------------ matching --
def match_concepts3(q):
    terms = ensure_grown()
    fq = ' ' + fold(q) + ' '
    qtokens = toks3(q)
    qstems = [stem(t) for t in qtokens]
    found = []
    for concept, per in terms.items():
        hit = None
        for lang, ts in per.items():
            for t in ts:
                ft = fold(t)
                if not ft:
                    continue
                if _CJK.search(ft) or ' ' in ft or '-' in ft \
                        or re.search(r'[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\uac00-\ud7a3]', ft):
                    if ft in fq or ft.replace('-', ' ') in fq:
                        hit = (concept, lang, t)
                        break
                elif any(s == stem(ft) or (len(ft) >= 4 and tok.startswith(ft))
                         for s, tok in zip(qstems, qtokens)):
                    hit = (concept, lang, t)
                    break
            if hit:
                break
        if hit:
            found.append(hit)
    have = {c for c, _, _ in found}
    for concept, groups in PATTERNS:
        if concept in have:
            continue
        if all(_group_hit(GROUPS[g], fq, qtokens) for g in groups):
            found.append((concept, 'pattern', '+'.join(groups)))
            have.add(concept)
    # people-word + entity (no count word) still means population, but
    # never when another indicator already fired (people without a job
    # is unemployment, not population).
    if 'population' not in have and have & g2.ENTITY_CONCEPTS \
            and not (have & g2.INDICATOR):
        if _group_hit(GROUPS['people'], fq, qtokens):
            found.append(('population', 'pattern', 'people+entity'))
    return found

# ------------------------------------------------------- language detect --
FUNC = {
 'de': ['wie', 'viele', 'der', 'die', 'das', 'und', 'hat', 'menschen', 'ohne', 'anteil'],
 'fr': ['combien', 'les', 'des', 'est', 'dans', 'part', 'sans', 'temps'],
 'es': ['cuantos', 'cuanto', 'los', 'las', 'una', 'sin', 'proporcion', 'cuota'],
 'it': ['quanti', 'quanto', 'gli', 'delle', 'senza', 'quota', 'persone'],
 'nl': ['hoeveel', 'hoe', 'het', 'een', 'van', 'zonder', 'aandeel', 'mensen'],
 'pt': ['quantos', 'quanto', 'os', 'as', 'uma', 'sem', 'quota', 'pessoas'],
 'en': ['how', 'many', 'the', 'of', 'people', 'share', 'without', 'live'],
}
DIACRITIC = [('ß', 'de'), ('ö', 'de'), ('ü', 'de'), ('ñ', 'es'), ('ã', 'pt'),
             ('õ', 'pt'), ('ç', 'fr'), ('ê', 'fr'), ('à', 'fr')]

def detect_lang3(q):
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
    qt = set(toks3(q))
    scores = {l: sum(1 for w in ws if w in qt) for l, ws in FUNC.items()}
    for ch, lang in DIACRITIC:
        if ch in q.lower():
            scores[lang] = scores.get(lang, 0) + 2
    best = max(scores, key=scores.get) if scores else 'en'
    return best if scores.get(best, 0) > 0 else 'en'

# ------------------------------------------------------------- cell-3 run --
def install(idx):
    """Patch tokenizer + concept matching + language detection into cell 2."""
    ensure_grown(idx)
    g2.match_concepts = match_concepts3
    g2.detect_lang = detect_lang3
    return idx

def build_index_cell3():
    retrieval.toks = toks3  # Index construction + search share module global
    idx = g2.prepare(Index())
    install(idx)
    return idx

def gateway_search3(idx, q, k=10):
    return g2.gateway_search(idx, q, k)

def score3(idx, queries):
    # reuse cell-2 scorer; mode 'cell2' now runs patched gateway
    return g2.score(idx, queries, 'cell2')

if __name__ == '__main__':
    # --- before: cell 2 exactly as frozen ---
    idx2 = g2.prepare(Index())
    from paraphrase_blind import QUERIES as PARA_Q, SPECS as PARA_S
    para = [dict(intent=i, lang=l, query=q, spec=PARA_S[i])
            for i, per in PARA_Q.items() for l, q in per.items()]
    before = g2.score(idx2, para, 'cell2')
    # --- after: cell 3 ---
    idx3 = build_index_cell3()
    print('growth', json.dumps({k: GROWTH_LOG[k] for k in
          ('before_terms', 'bank_added', 'corpus_mined_added', 'after_terms',
           'concepts')}, ensure_ascii=False))
    print('corpus_mined', GROWTH_LOG.get('corpus_mined'))
    print('conflicts', GROWTH_LOG['conflicts_skipped'],
          'multi', GROWTH_LOG['multi_concept_terms'])
    after = score3(idx3, para)
    main13 = g2.build_queries(g1.INTENTS, LANGS)
    blind13 = g2.build_queries(g2.BLIND_INTENTS, LANGS)
    main_after = score3(idx3, main13)
    blind_after = score3(idx3, blind13)
    for name, s in [('paraphrase52_before_cell2', before),
                    ('paraphrase52_after_cell3', after),
                    ('main13_after_cell3', main_after),
                    ('blind13_after_cell3', blind_after)]:
        print(name, s['overall'], 'lat', s['latency_ms_avg'])
        print(' by_lang R5', {l: v['recall5'] for l, v in s['by_lang'].items()})
        print(' by_intent R5', {i: v['recall5'] for i, v in s['by_intent'].items()})
    result = dict(generated='2026-12-25', docs=len(idx3.docs),
                  sources_with_entries=len(set(d['source'] for d in idx3.docs)),
                  languages=LANGS, growth_log=GROWTH_LOG,
                  boundaries=dict(local_only=True, gw_connected=False,
                                  aladdin_delivered=False, perfect=False,
                                  all_languages=False,
                                  note='13 languages, grown dictionary on 384 local '
                                       'entries; paraphrase52 is now a development '
                                       'set (cell-3 tuned against its failure class), '
                                       'fresh paraphrase2 reported separately; no MT '
                                       'service, no embedding (DEGRADED)'))
    for name, s in [('paraphrase52_before', before), ('paraphrase52_after', after),
                    ('main13_after', main_after), ('blind13_after', blind_after)]:
        result[name] = {k: v for k, v in s.items() if k != 'rows'}
        result[name + '_rows'] = s['rows']
    json.dump(result, open(os.path.join(OUT, 'results.json'), 'w'),
              ensure_ascii=False, indent=2)
