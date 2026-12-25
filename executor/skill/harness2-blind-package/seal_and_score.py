#!/usr/bin/env python3
"""harness2 六弟盲测题包: seal(冻结校验+哈希) / score(哈希对版才跑分).
黑盒使用: 出题席不要读 trial router 同义表; 本脚本内部复用 trial10 路由作代理测量."""
import json, pathlib, hashlib, sys, importlib.util
from collections import Counter
HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent
SPEC = json.loads((HERE / 'spec.json').read_text())
CONNECTORS = ['然后', '之后', '接着', '顺便', '最后再', '完了再']

def load_sub(path):
    d = json.loads(pathlib.Path(path).read_text())
    return d, d.get('queries', [])

def validate(d, qs):
    errs = []
    if d.get('author') != 'liudi': errs.append('author must be liudi')
    if len(qs) != SPEC['total']: errs.append(f"total {len(qs)} != {SPEC['total']}")
    ids = [x.get('id') for x in qs]
    if len(set(ids)) != len(ids): errs.append('duplicate id')
    texts = [x.get('q', '').strip() for x in qs]
    if len(set(texts)) != len(texts): errs.append('duplicate q')
    if any(len(t) < 4 for t in texts): errs.append('q too short (<4 chars)')
    if any('<' in t or '自拟' in t for t in texts): errs.append('template placeholder left')
    strata = Counter(x.get('stratum') for x in qs)
    for k, v in SPEC['strata'].items():
        if strata.get(k, 0) != v['n']: errs.append(f"stratum {k} {strata.get(k,0)} != {v['n']}")
    grids = SPEC['coverage']['grids']
    expect = Counter(x.get('expect') for x in qs)
    for g in grids:
        if expect.get(g, 0) < 1: errs.append(f'grid uncovered: {g}')
        if expect.get(g, 0) > SPEC['coverage']['each_grid_at_most']: errs.append(f'grid over cap: {g}')
    if expect.get('触发·日常', 0) > SPEC['coverage']['fallback_触发·日常_at_most']:
        errs.append('fallback over cap')
    for x in qs:
        if x.get('expect') not in grids: errs.append(f"bad expect {x.get('id')}: {x.get('expect')}")
        if x.get('stratum') == 'C_compound_first_action' and not any(c in x.get('q','') for c in CONNECTORS):
            errs.append(f"C stratum missing connector: {x.get('id')}")
    old = set()
    for t in range(1, 11):
        p = ROOT / f'trial{t}-20261225' / 'queries.json'
        if p.exists():
            old |= {x['q'] for x in json.loads(p.read_text())['queries']}
    overlap = sorted(set(texts) & old)
    if overlap: errs.append(f'overlap with trial1-10 exposed sets: {overlap}')
    return errs, {'strata': dict(strata), 'expect': dict(expect), 'overlap': overlap}

def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()

def seal(path):
    d, qs = load_sub(path)
    errs, stats = validate(d, qs)
    if errs:
        print('SEAL REJECT'); [print(' -', e) for e in errs]; return 1
    manifest = {'package': SPEC['package'], 'queries_file': str(path), 'queries_sha256': sha(path),
                'total': len(qs), 'stats': stats, 'criteria': SPEC['criteria_frozen_before_run']}
    out = HERE / 'seal-manifest.json'
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    print('SEALED', manifest['queries_sha256'], 'total', len(qs), 'manifest', out)
    return 0

def score(path):
    man_p = HERE / 'seal-manifest.json'
    if not man_p.exists():
        print('SCORE REFUSED: no seal-manifest, seal first'); return 1
    man = json.loads(man_p.read_text())
    if sha(path) != man['queries_sha256']:
        print('SCORE REFUSED: hash mismatch, frozen set changed'); return 1
    d, qs = load_sub(path)
    errs, stats = validate(d, qs)
    if errs:
        print('SCORE REFUSED: invalid', errs); return 1
    spec_mod = importlib.util.spec_from_file_location('router10', ROOT / 'trial10-20261225' / 'router_probe.py')
    mod = importlib.util.module_from_spec(spec_mod); spec_mod.loader.exec_module(mod)
    rows = mod.parse_nav()
    res = {}
    for v in ['base', 'B_syn2']:
        r = mod.run(qs, rows, v); res[v] = r
        per = {}
        for x, det in zip(qs, r['detail']):
            per.setdefault(x['stratum'], [0, 0]); per[x['stratum']][1] += 1; per[x['stratum']][0] += det['ok']
        r['per_stratum'] = {k: f'{a}/{b}' for k, (a, b) in per.items()}
        print(v, f"{r['correct']}/{r['n']}", 'acc', r['accuracy'], 'wasted', r['wasted_bytes_wrong_grid'], 'ties', r['tie_queries'], r['per_stratum'])
    c = res['B_syn2']['correct']
    per_ok = all(int(s.split('/')[0]) >= 5 for s in res['B_syn2']['per_stratum'].values())
    verdict = '过(定版候选交主席裁)' if c >= 38 and per_ok else ('待补' if c >= 34 else '不过')
    out = {'queries_sha256': man['queries_sha256'], 'nav_bytes': mod.NAV.stat().st_size,
           'nav_sha256': sha(mod.NAV), 'base': res['base'], 'B_syn2': res['B_syn2'], 'verdict': verdict}
    (HERE / 'score-results.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print('VERDICT', verdict)
    for det in res['B_syn2']['detail']:
        if not det['ok']: print('MISS', det['q'], 'expect', det['expect'], 'got', det['got'])
    return 0

if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in ('seal', 'score'):
        print('usage: seal_and_score.py seal|score <liudi-queries.json>'); sys.exit(2)
    sys.exit(seal(sys.argv[2]) if sys.argv[1] == 'seal' else score(sys.argv[2]))
