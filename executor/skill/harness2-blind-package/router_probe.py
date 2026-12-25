#!/usr/bin/env python3
"""harness2 trial10 Probe: qualifier colloquial single piece new blind set.
Variants: base(zero-rest) / B(qualifier colloquial syn +3) only.
Criteria frozen in propose.md before run."""
import json, pathlib, re, hashlib, time, difflib

HOME = pathlib.Path.home()
NAV = HOME / 'workspace/repos/nexus-skills/skills/flash-ignition/NAV-MAP.md'
HERE = pathlib.Path(__file__).parent
FALLBACK = '触发·日常'
MARKERS = ['新活', '接一下', '开工', '接单', '截图', '闹钟', '交付', '异常', '醒来', '闪念', '登记']
CONNECTORS = ['然后', '之后', '接着', '顺便', '最后再', '完了再', '再']
SINGLE_BONUS = 3
STRATA = {'A_daily_vs_specialist': (0, 12), 'B_specialist_vs_other': (12, 24), 'C_outward_number_stuck_new': (24, 36)}
VARIANTS = ['base', 'B_syn2']

SYN = {
    '截图': ['截图发', '发你了看看'], '开工': ['新活来了', '接一下'],
    '采集源': ['抓数据', '数据的源'], '八维': ['照一下八维'],
    '方向不明': ['没方向', '往哪走'], '图外': ['图上没有'],
    '卡住': ['卡住了', '想第二遍'], '交数字': ['交数'],
    '拆步派单': ['拆成六线', '派下去'], '协同报法': ['拼口报'],
    '补位': ['线空了', '补上'], '双账': ['对一次账', '对账'],
    '努力工作中': ['头像又变'], '长活整段': ['长活整段别断'],
    '验收': ['交之前验收'], '重大决策': ['大事', '拿不定主意', '商量'],
    '对外承诺': ['对外答应'], '冲突检查': ['查冲突'],
    '上下文压力': ['上下文快满'], '驾驶舱': ['驾驶舱页面'],
    '定价': ['收多少钱'], '去AI味': ['别有AI味', 'AI味'],
    '排障': ['报错'], '外部技能': ['外面技能', '想装进来'],
    '全语言检索': ['多语言查'],
}

SYN2 = {
    '卡住报卡点': ['报一声'], '卡住商量': ['找人聊'], '卡住三情形': ['想不通'],
    '开工接单': ['活到手'], '接单定位': ['入图定位'],
    '交付前': ['把关'], '交付日常': ['交活了'],
    '双账日常': ['例行'], '双账闹钟': ['到点提醒'], '闹钟日常': ['提醒我'],
    '难决照八维': ['拍板前照'], '难决定因': ['找根源'],
    '判定日判定': ['下结论'], '判定日对齐': ['对一对'], '改版对齐': ['对一对'],
    '设计改版': ['换个样子'], '降级判定': ['先判一下'], '降级信号': ['苗头'],
    '水位判定': ['够不够'], '水位告警': ['报警'],
    '上下文压力判定': ['吃紧'], '上下文压力接管': ['接手'],
    '对外结论商量': ['一起定说法'], '对外结论推演': ['推一推'],
    '数对不上': ['一起核'], '两数对不上': ['找根源'],
    '卡死检查补位': ['线空'], '卡死检查带队': ['检查头像'],
    '停摆醒来': ['停摆醒来补捞'], '停摆': ['头像又变'],
    '新系统': ['新东西'], '新功能': ['一起商量'], '新文章': ['抓数据'],
    '切片方向断八问': ['切片方向断'],
}

def parse_nav():
    rows = []
    for line in NAV.read_text().splitlines():
        m = re.match(r'\| ([^|]+) \| ([^|]+) \| (grids/[^ |]+) \| ([\d,]+) \|', line)
        if m:
            rows.append({'grid': m.group(1).strip(), 'trigger': m.group(2).strip(),
                         'file': m.group(3).strip(), 'bytes': int(m.group(4).replace(',', ''))})
    return rows

def split_segments(q):
    best = None
    for c in CONNECTORS:
        i = q.find(c)
        if i > 0 and (best is None or i < best[0] or (i == best[0] and len(c) > len(best[1]))):
            best = (i, c)
    if best is None:
        return q, ''
    i, c = best
    return q[:i], q[i + len(c):]

def bigrams(s):
    s = re.sub(r'[^0-9a-zA-Z\u4e00-\u9fff]', '', s)
    return {s[i:i+2] for i in range(len(s)-1)}

SHARED = set()
def seg_score(seg, r, variant='base'):
    if not seg:
        return 0
    hits = bigrams(seg) & bigrams(r['grid'] + r['trigger'])
    if variant in ('A_discount', 'AB'):
        hits = hits - SHARED
    s = len(hits)
    for trig, colloqs in SYN.items():
        if trig in r['trigger'] and any(c in seg for c in colloqs):
            s += 3
    if variant in ('B_syn2', 'AB'):
        tokens = r['trigger'].split('/')
        for trig, colloqs in SYN2.items():
            if trig in tokens and any(c in seg for c in colloqs):
                s += 3
    return s

def single_bonus(first, r):
    return SINGLE_BONUS * sum(1 for t in r['trigger'].split('/')
                              if len(t) == 1 and t in first)

def score(q, r, variant):
    first, rest = split_segments(q)
    return seg_score(first, r, variant)

def exact_hits(q, r):
    seg = split_segments(q)[0]
    return sum(1 for t in r['trigger'].split('/') if t and t in seg)

def route(q, rows, variant):
    scored = [(score(q, r, variant), i, r) for i, r in enumerate(rows)]
    top = max(s for s, _, _ in scored)
    tied = [(i, r) for s, i, r in scored if s == top]
    if len(tied) == 1:
        return tied[0][1], len(tied)
    max_exact = max(exact_hits(q, r) for _, r in tied)
    marker_seg = split_segments(q)[0]
    def key(item):
        i, r = item
        ex = exact_hits(q, r)
        protected = (r['grid'] == FALLBACK and ex == max_exact
                     and any(m in marker_seg for m in MARKERS))
        return (-ex, 0 if protected else 1, len(r['trigger'].split('/')), i)
    return sorted(tied, key=key)[0][1], len(tied)

def run(queries, rows, variant):
    t0 = time.perf_counter()
    detail, correct, wasted, ties = [], 0, 0, 0
    for item in queries:
        got, ntied = route(item['q'], rows, variant)
        ok = got['grid'] == item['expect']
        correct += ok
        ties += ntied > 1
        if not ok:
            wasted += got['bytes']
        detail.append({'q': item['q'], 'expect': item['expect'], 'got': got['grid'],
                       'ok': ok, 'tied_top': ntied})
    ms = (time.perf_counter() - t0) * 1000
    return {'n': len(queries), 'correct': correct,
            'accuracy': round(correct / len(queries), 4) if queries else None,
            'wasted_bytes_wrong_grid': wasted, 'tie_queries': ties,
            'ms_total': round(ms, 2), 'detail': detail}

def strata(detail):
    out = {}
    for name, (a, b) in STRATA.items():
        part = detail[a:b]
        out[name] = {'correct': sum(d['ok'] for d in part), 'n': len(part)}
    return out

COMPOSE_SENTENCE = ''
def compose(win):
    text = NAV.read_text()
    if not win:
        (HERE / 'NAV-MAP.composed.md').write_text(text)
        (HERE / 'compose.patch').write_text('# NO_WIN: no change, composed identical to current NAV-MAP\n')
        return len(text.encode()), (HERE / 'compose.patch').stat().st_size
    old = '路由后段零权先段独占计分、整词命中只认先段，后段强词不抢格。'
    new = old + COMPOSE_SENTENCE
    assert old in text
    text = text.replace(old, new, 1)
    (HERE / 'NAV-MAP.composed.md').write_text(text)
    patch = ''.join(difflib.unified_diff(
        NAV.read_text().splitlines(keepends=True), text.splitlines(keepends=True),
        fromfile='NAV-MAP.md', tofile='NAV-MAP.composed.md'))
    (HERE / 'compose.patch').write_text(patch)
    return len(text.encode()), len(patch.encode())

def main():
    rows = parse_nav()
    from collections import Counter
    _freq = Counter()
    for _r in rows:
        for _b in bigrams(_r['grid'] + _r['trigger']):
            _freq[_b] += 1
    SHARED.update(b for b, c in _freq.items() if c >= 2)
    queries = json.loads((HERE / 'queries.json').read_text())['queries']
    regs = {}
    for t in ['trial1', 'trial2', 'trial3', 'trial4', 'trial5', 'trial6', 'trial7', 'trial8', 'trial9']:
        regs[t] = json.loads((HERE.parent / (t + '-20261225') / 'queries.json').read_text())['queries']
    regs['written'] = [{'q': r['trigger'].split('/')[0], 'expect': r['grid']} for r in rows]
    overlaps = {t: sorted({x['q'] for x in queries} & {x['q'] for x in regs[t]})
                for t in regs if t != 'written'}
    singles = {r['grid']: [t for t in r['trigger'].split('/') if len(t) == 1]
               for r in rows if any(len(t) == 1 for t in r['trigger'].split('/'))}
    out = {
        'nav_map_bytes': NAV.stat().st_size,
        'nav_map_sha256': hashlib.sha256(NAV.read_bytes()).hexdigest(),
        'grids': len(rows),
        'queries_sha256': hashlib.sha256((HERE / 'queries.json').read_bytes()).hexdigest(),
        'overlaps': overlaps,
        'single_char_triggers': singles,
        'shared_bigrams': sorted(SHARED), 'syn2_tokens': sorted(SYN2),
        'variants': VARIANTS,
    }
    for v in VARIANTS:
        out[v] = run(queries, rows, v)
        out[v]['strata'] = strata(out[v]['detail'])
        for t, qs in regs.items():
            out[v + '_' + t + '_regression'] = run(qs, rows, v)
    reg_ok = all(out['B_syn2_' + t + '_regression']['accuracy']
                 >= out['base_' + t + '_regression']['accuracy'] for t in regs)
    win = out['B_syn2']['accuracy'] > out['base']['accuracy'] and reg_ok
    out['regression_ok'] = reg_ok
    out['verdict'] = 'WIN' if win else 'NO_WIN'
    a_inc = 0
    b_inc = out['B_syn2']['correct'] - out['base']['correct']
    out['ablation'] = {'A_increment_over_B': a_inc, 'B_increment_over_A': b_inc}
    global COMPOSE_SENTENCE
    parts = []
    if b_inc > 0:
        parts.append('先段同形子串以限定口语定格（卡住报一声/找人聊/想不通、交付把关/交活了、双账例行/到点提醒、难决拍板前照/找根源、判定日下结论/对一对、改版换个样子、降级先判一下/苗头、水位够不够/报警、上下文吃紧/接手、对外结论一起定说法/推一推、数对不上一起核、停摆醒来补捞、新东西入图），共享词干不单独定格')
    if a_inc > 0:
        parts.append('同形词干bigram跨格共享折价计分')
    COMPOSE_SENTENCE = '；'.join(parts) + '。' if parts else ''
    out['compose_sentence'] = COMPOSE_SENTENCE
    composed_bytes, patch_bytes = compose(win)
    out['composed_bytes'] = composed_bytes
    out['patch_bytes'] = patch_bytes
    (HERE / 'results.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    for v in VARIANTS:
        r = out[v]
        st = ' '.join('%s=%d/%d' % (k, x['correct'], x['n']) for k, x in r['strata'].items())
        print(v, '%d/%d acc=%s wasted=%dB ties=%d' % (r['correct'], r['n'], r['accuracy'], r['wasted_bytes_wrong_grid'], r['tie_queries']), st)
    for t in regs:
        print('regression', t, ' '.join('%s=%d/%d' % (v, out[v + '_' + t + '_regression']['correct'], out[v + '_' + t + '_regression']['n']) for v in VARIANTS))
    print('verdict', out['verdict'], 'reg_ok', reg_ok, 'grids', out['grids'],
          'composed', composed_bytes, 'patch', patch_bytes, 'singles', singles)
    for v in VARIANTS:
        for d in out[v]['detail']:
            if not d['ok']:
                print('MISS', v, d['q'], 'expect', d['expect'], 'got', d['got'], 'tied', d['tied_top'])

if __name__ == '__main__':
    main()
