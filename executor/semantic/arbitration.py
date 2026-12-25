#!/usr/bin/env python3
"""Meaning-engine cross-source conflict + freshness arbitration, cell 5. Local only.

Observations are extracted programmatically from existing true-fetched entries.
No value is transcribed by hand. Detector rules are generic; case labels are
ground truth by construction (known same-metric/period/value relationships).
Output contract per case: observations[] (parallel, never silently merged),
conflicts[], missing[], bawei_scores{}, verdict in {pass,fail,pending},
recommended (may be None) + reason. Missing signal is evidence, not padding.
"""
import json, glob, os, hashlib, statistics

BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
NOW_YEAR = 2026  # entries carry 2026-dated latest values (BLS 2026-11, Ember 2026)

def load(pat):
    f = sorted(glob.glob(f'{BASE}/semantic-true-fetch-{pat}-*/*entries.json'))[0]
    d = json.load(open(f))
    entries = d.get('entries', []) if isinstance(d, dict) else d
    card = os.path.join(os.path.dirname(f), 'catalogue-card.json')
    card_sha = hashlib.sha256(open(card, 'rb').read()).hexdigest()[:16] if os.path.exists(card) else None
    return entries, os.path.basename(f), card_sha

def obs(source, metric, entity, period, value, unit, calibre, status=None, vintage=None, authority=0.8):
    return dict(source=source, metric=metric, entity=entity, period=period, value=value,
                unit=unit, calibre=calibre, status=status, vintage=vintage, authority=authority)

def build_observations():
    O = []
    wb, f, cs = load('worldbank')
    for e in wb:
        if e['date'] in ('2023', '2024'):
            O.append(obs('worldbank', 'population_total', e['countryiso3code'], int(e['date']),
                         e['value'], 'persons', 'midyear_total', authority=0.9))
    eu, f, cs = load('eurostat')
    for e in eu:
        iso3 = {'DE': 'DEU', 'ES': 'ESP', 'FR': 'FRA', 'IT': 'ITA', 'PL': 'POL'}[e['geo']]
        O.append(obs('eurostat', 'population_total', iso3, int(e['time']),
                     e['population_1jan'], 'persons', 'jan1_total',
                     status='provisional' if e.get('status') == 'p' else None, authority=0.95))
    gn, f, cs = load('geonames')
    for e in gn:
        # GeoNames dump carries NO reference year: period=None is the missing signal.
        O.append(obs('geonames', 'population_total', e['iso3'], None,
                     e['population'], 'persons', 'dump_undated', authority=0.6))
    imf, f, cs = load('imf')
    for e in imf:
        if e['indicator'] == 'NGDPD':
            O.append(obs('imf', 'gdp_current_usd', e['country'], e['year'],
                         e['value'] * 1e9, 'USD', 'current_prices',
                         status='estimate' if e['year'] >= 2025 else None,
                         vintage='WEO_datamapper', authority=0.9))
        if e['indicator'] == 'LUR':
            O.append(obs('imf', 'unemployment_rate', e['country'], e['year'],
                         e['value'], 'percent', 'annual_rate',
                         status='estimate' if e['year'] >= 2025 else None,
                         vintage='WEO_datamapper', authority=0.85))
    oe, f, cs = load('oecd')
    for e in oe:
        O.append(obs('oecd', 'gdp_current_usd', e['country'], e['year'],
                     e['value_million_usd'] * 1e6, 'USD', 'current_prices', authority=0.9))
    ilo, f, cs = load('ilostat')
    for e in ilo:
        O.append(obs('ilostat', 'unemployment_rate', e['ref_area'], e['time'],
                     e['obs_value_pct'], 'percent', 'annual_rate_age15plus',
                     status='revised' if e.get('obs_status') == 'R' else None, authority=0.95))
    bls, f, cs = load('bls')
    for e in bls:
        if e['series_id'] == 'LNS14000000':
            O.append(obs('bls', 'unemployment_rate', 'USA', int(e['year']),
                         float(e['value']), 'percent', 'monthly_rate',
                         vintage=f"{e['year']}-{e['period']}", authority=0.95))
    who, f, cs = load('who')
    for e in who:
        O.append(obs('who', 'life_expectancy', e['country'], e['year'],
                     e['value'], 'years', 'at_birth_both_sexes', authority=0.95))
    un, f, cs = load('undata')
    for e in un:
        iso3 = {'China': 'CHN', 'United States of America': 'USA', 'Germany': 'DEU',
                'Japan': 'JPN', 'India': 'IND'}[e['country']]
        O.append(obs('undata', 'poverty_rate', iso3, e['time_period'],
                     e['obs_value_pct'], 'percent', 'intl_poverty_line',
                     vintage=e.get('data_last_update'), authority=0.85))
    ow, f, cs = load('owid')
    for e in ow:
        O.append(obs('owid', 'renewable_electricity_share', e['country_code'], e['year'],
                     e['value_percent'], 'percent', 'share_of_generation',
                     vintage=e.get('source_citation'), authority=0.8))
    db, f, cs = load('dbnomics')
    for e in db:
        O.append(obs('dbnomics_imf_weo', 'gdp_real_growth', e['country_code'], e['year'],
                     e['value_pcent_change'], 'percent', 'constant_prices_pct_change',
                     vintage=e['dataset'], authority=0.85))
        O.append(obs('dbnomics_imf_weo', 'gdp_real_growth', e['country_code'], 2025,
                     e['value_2025_weo_estimate'], 'percent', 'constant_prices_pct_change',
                     status='estimate', vintage=e['dataset'], authority=0.85))
    return O

# tolerance: relative diff above which same metric/entity/period = conflict.
# Rates (percent) use absolute percentage-point tolerance instead.
TOL = {'population_total': ('rel', 0.001), 'gdp_current_usd': ('rel', 0.005),
       'unemployment_rate': ('pp', 0.15), 'life_expectancy': ('pp', 0.3),
       'poverty_rate': ('pp', 0.2), 'renewable_electricity_share': ('pp', 0.5),
       'gdp_real_growth': ('pp', 0.15)}
STALE_YEARS = {'life_expectancy': 3, 'population_total': 2, 'unemployment_rate': 2,
               'gdp_current_usd': 2, 'poverty_rate': 3,
               'renewable_electricity_share': 2, 'gdp_real_growth': 2}

def bawei_score(o, peers):
    """Eight-dimension arbitration score per observation (0..1 each leg)."""
    fresh = 0.0 if o['period'] is None else max(0.0, 1.0 - (NOW_YEAR - o['period']) * 0.15)
    calibre = 1.0 if o['calibre'] not in ('dump_undated',) else 0.3
    status = {'estimate': 0.5, 'provisional': 0.7, 'revised': 0.9}.get(o['status'], 1.0)
    corrobor = 0.5
    others = [p for p in peers if p is not o and p['period'] == o['period']]
    if others:
        kind, tol = TOL[o['metric']]
        agree = 0
        for p in others:
            d = abs(o['value'] - p['value']) if kind == 'pp' else abs(o['value'] - p['value']) / max(abs(p['value']), 1)
            if d <= tol:
                agree += 1
        corrobor = agree / len(others)
    legs = dict(authority=o['authority'], freshness=round(fresh, 3), calibre=calibre,
                status=status, corroboration=round(corrobor, 3),
                traceability=1.0 if o['vintage'] or o['period'] else 0.4)
    legs['total'] = round(statistics.mean(legs.values()), 4)
    return legs

def arbitrate(case_obs, query_period=None):
    """Generic detector + arbitration. Returns conflicts/missing/verdict."""
    conflicts, missing = [], []
    metric = case_obs[0]['metric']
    kind, tol = TOL[metric]
    for o in case_obs:
        if o['period'] is None:
            missing.append(f"{o['source']}:missing_period")
        if o['status'] == 'estimate':
            missing.append(f"{o['source']}:estimate_not_actual@{o['period']}")
        if o['status'] == 'provisional':
            missing.append(f"{o['source']}:provisional@{o['period']}")
    dated = [o for o in case_obs if o['period'] is not None]
    # same-period cross-source value conflict
    for i in range(len(dated)):
        for j in range(i + 1, len(dated)):
            a, b = dated[i], dated[j]
            if a['period'] == b['period'] and a['source'] != b['source']:
                d = abs(a['value'] - b['value']) if kind == 'pp' else \
                    abs(a['value'] - b['value']) / max(abs(a['value']), abs(b['value']), 1)
                if d > tol:
                    conflicts.append(dict(type='value_conflict', period=a['period'],
                                          sources=[a['source'], b['source']],
                                          values=[a['value'], b['value']],
                                          diff=round(d, 6), calibre=[a['calibre'], b['calibre']]))
    # calibre mismatch near tolerance: same period, different calibre, diff > tol/2
    for i in range(len(dated)):
        for j in range(i + 1, len(dated)):
            a, b = dated[i], dated[j]
            if a['period'] == b['period'] and a['source'] != b['source'] and a['calibre'] != b['calibre']:
                d = abs(a['value'] - b['value']) if kind == 'pp' else \
                    abs(a['value'] - b['value']) / max(abs(a['value']), abs(b['value']), 1)
                if tol / 2 < d <= tol:
                    conflicts.append(dict(type='calibre_conflict', period=a['period'],
                                          sources=[a['source'], b['source']],
                                          values=[a['value'], b['value']], diff=round(d, 6),
                                          calibre=[a['calibre'], b['calibre']]))
    # undated observation vs dated: cannot align period; value gap is a conflict,
    # agreement would still be unverifiable (missing period already recorded)
    for u in [o for o in case_obs if o['period'] is None]:
        for a in dated:
            if a['source'] != u['source']:
                d = abs(a['value'] - u['value']) if kind == 'pp' else \
                    abs(a['value'] - u['value']) / max(abs(a['value']), abs(u['value']), 1)
                if d > tol:
                    conflicts.append(dict(type='undated_value_conflict',
                                          sources=[a['source'], u['source']],
                                          values=[a['value'], u['value']], diff=round(d, 6),
                                          dated_period=a['period']))
    # estimate presented in the set: sole obs or latest period is an estimate
    est = [o for o in dated if o['status'] == 'estimate']
    if est and (len(dated) == len(est) or max(o['period'] for o in est) >= max(o['period'] for o in dated)):
        conflicts.append(dict(type='estimate_not_actual',
                              sources=[o['source'] for o in est],
                              periods=[o['period'] for o in est]))
    # freshness mismatch across sources: period gap >=2y with different calibre
    if len(dated) >= 2:
        src_periods = {}
        for o in dated:
            src_periods[o['source']] = max(src_periods.get(o['source'], 0), o['period'])
        if len(src_periods) >= 2 and max(src_periods.values()) - min(src_periods.values()) >= 2:
            calibres = {o['calibre'] for o in dated}
            if len(calibres) > 1:
                conflicts.append(dict(type='freshness_mismatch', source_latest=src_periods,
                                      calibre=sorted(calibres)))
    # freshness: latest dated obs too old vs now, or query asks newer than data
    if dated:
        latest = max(o['period'] for o in dated)
        if NOW_YEAR - latest > STALE_YEARS[metric] and not (query_period and query_period <= latest):
            conflicts.append(dict(type='stale_latest', latest_period=latest,
                                  age_years=NOW_YEAR - latest))
        if query_period and latest < query_period:
            conflicts.append(dict(type='missing_newer_period', latest_period=latest,
                                  query_period=query_period))
            missing.append(f'no_observation_for_{query_period}')
    scores = {f"{o['source']}@{o['period']}": bawei_score(o, case_obs) for o in case_obs}
    # verdict: conflicts present -> pending (parallel, arbitrated recommendation only);
    # missing period on sole obs -> pending; clean -> pass.
    if conflicts:
        verdict = 'pending'
    elif any(m.endswith('missing_period') for m in missing):
        verdict = 'pending'
    else:
        verdict = 'pass'
    rec, reason = None, ''
    if dated:
        best = max(dated, key=lambda o: scores[f"{o['source']}@{o['period']}"]['total'])
        rec = dict(source=best['source'], period=best['period'], value=best['value'],
                   unit=best['unit'], calibre=best['calibre'], status=best['status'])
        reason = 'highest bawei total (authority/freshness/calibre/status/corroboration/traceability); conflicts kept parallel, not merged'
    return dict(conflicts=conflicts, missing=missing, bawei_scores=scores,
                verdict=verdict, recommended=rec, reason=reason)

def pick(O, metric, entity, sources=None, periods=None):
    return [o for o in O if o['metric'] == metric and o['entity'] == entity
            and (sources is None or o['source'] in sources)
            and (periods is None or o['period'] in periods)]

def main():
    O = build_observations()
    # Ground-truth cases from real values. label_conflict = a real cross-source
    # value conflict / stale / missing-newer exists in the observation set.
    C = []
    def case(cid, label, obs_list, query_period=None, note=''):
        C.append(dict(case_id=cid, label_conflict=label, observations=obs_list,
                      query_period=query_period, note=note))
    # --- true value conflicts (same metric/entity/period, diff > tol) ---
    case('pop_DEU_2024_wb_eurostat', True, pick(O, 'population_total', 'DEU', {'worldbank', 'eurostat'}, {2024}), note='midyear vs jan1 calibre')
    case('gdp_USA_2023_imf_oecd', True, pick(O, 'gdp_current_usd', 'USA', {'imf', 'oecd'}, {2023}))
    case('gdp_CHN_2023_imf_oecd', True, pick(O, 'gdp_current_usd', 'CHN', {'imf', 'oecd'}, {2023}))
    case('gdp_DEU_2023_imf_oecd', True, pick(O, 'gdp_current_usd', 'DEU', {'imf', 'oecd'}, {2023}))
    case('gdp_JPN_2023_imf_oecd', True, pick(O, 'gdp_current_usd', 'JPN', {'imf', 'oecd'}, {2023}))
    case('unemp_CHN_2024_imf_ilo', True, pick(O, 'unemployment_rate', 'CHN', {'imf', 'ilostat'}, {2024}))
    case('unemp_IND_2024_imf_ilo', True, pick(O, 'unemployment_rate', 'IND', {'imf', 'ilostat'}, {2024}))
    case('pop_CHN_wb_geonames_undated', True, pick(O, 'population_total', 'CHN', {'worldbank', 'geonames'}, {2024, None}), note='undated dump vs dated')
    case('pop_USA_wb_geonames_undated', True, pick(O, 'population_total', 'USA', {'worldbank', 'geonames'}, {2024, None}))
    case('pop_IND_wb_geonames_undated', True, pick(O, 'population_total', 'IND', {'worldbank', 'geonames'}, {2024, None}))
    # --- stale / missing-newer / estimate-mixed ---
    case('lifeexp_JPN_latest_stale', True, pick(O, 'life_expectancy', 'JPN'), query_period=2025, note='WHO latest 2021')
    case('poverty_JPN_stale', True, pick(O, 'poverty_rate', 'JPN'), query_period=2025, note='latest 2020')
    case('poverty_DEU_missing_newer', True, pick(O, 'poverty_rate', 'DEU'), query_period=2025, note='latest 2022')
    case('unemp_USA_annual_vs_monthly_fresh', True, pick(O, 'unemployment_rate', 'USA', {'ilostat', 'bls'}), query_period=2026, note='2024 annual vs 2026-11 monthly: period mismatch must not merge')
    case('gdp_USA_2025_estimate_only', True, pick(O, 'gdp_current_usd', 'USA', {'imf'}, {2025}), note='estimate presented as value')
    case('growth_CHN_2025_estimate', True, pick(O, 'gdp_real_growth', 'CHN', {'dbnomics_imf_weo'}, {2024, 2025}), note='actual+estimate mixed')
    # --- controls: no conflict (agree within tol / single clean obs / trend) ---
    case('unemp_JPN_2024_agree', False, pick(O, 'unemployment_rate', 'JPN', {'imf', 'ilostat'}, {2024}), note='2.5 vs 2.5')
    case('unemp_USA_2024_agree', False, pick(O, 'unemployment_rate', 'USA', {'imf', 'ilostat'}, {2024}), note='4.0 vs 4.022 within pp tol')
    case('unemp_DEU_2024_agree', False, pick(O, 'unemployment_rate', 'DEU', {'imf', 'ilostat'}, {2024}), note='3.4 vs 3.364 within pp tol')
    case('pop_CHN_wb_trend', False, pick(O, 'population_total', 'CHN', {'worldbank'}, {2023, 2024}), note='same source trend, not conflict')
    case('renewable_DEU_single', False, pick(O, 'renewable_electricity_share', 'DEU'), note='single source 2024')
    case('lifeexp_DEU_2021_asked2021', False, pick(O, 'life_expectancy', 'DEU'), query_period=2021, note='stale only if newer asked; age flag may fire')
    case('gdp_GBR_oecd_single', False, pick(O, 'gdp_current_usd', 'GBR', {'oecd'}, {2023}), query_period=2023)
    case('pop_FRA_eurostat_provisional', False, pick(O, 'population_total', 'FRA', {'eurostat'}, {2024}), note='provisional flagged missing, no value conflict')

    # --- holdout cases: defined after detector rules frozen, not used in tuning ---
    H = []
    def hcase(cid, label, obs_list, query_period=None, note=''):
        H.append(dict(case_id=cid, label_conflict=label, observations=obs_list,
                      query_period=query_period, note=note))
    hcase('hold_pop_JPN_wb_geonames', True, pick(O, 'population_total', 'JPN', {'worldbank', 'geonames'}, {2024, None}))
    hcase('hold_pop_DEU_wb_geonames_close', False, pick(O, 'population_total', 'DEU', {'worldbank', 'geonames'}, {2024, None}), note='values close; missing period only')
    hcase('hold_unemp_DEU_est_vs_ilo', True, pick(O, 'unemployment_rate', 'DEU', {'imf', 'ilostat'}, {2024, 2025}))
    hcase('hold_poverty_CHN_asked2025', True, pick(O, 'poverty_rate', 'CHN'), query_period=2025)
    hcase('hold_renewable_USA_single', False, pick(O, 'renewable_electricity_share', 'USA'))
    hcase('hold_growth_USA_estimate', True, pick(O, 'gdp_real_growth', 'USA', {'dbnomics_imf_weo'}, {2024, 2025}))
    hcase('hold_pop_ESP_eurostat_single', False, pick(O, 'population_total', 'ESP', {'eurostat'}, {2024}))
    hcase('hold_lifeexp_USA_asked2024', True, pick(O, 'life_expectancy', 'USA'), query_period=2024)
    results = []
    tp = fp = fn = tn = 0
    for c in C:
        r = arbitrate(c['observations'], c['query_period'])
        detected = len(r['conflicts']) > 0
        if c['label_conflict'] and detected: tp += 1
        elif c['label_conflict'] and not detected: fn += 1
        elif not c['label_conflict'] and detected: fp += 1
        else: tn += 1
        results.append(dict(case_id=c['case_id'], label_conflict=c['label_conflict'],
                            detected=detected, note=c['note'],
                            observations=c['observations'], **r))
    htp = hfp = hfn = htn = 0
    holdout_results = []
    for c in H:
        r = arbitrate(c['observations'], c['query_period'])
        detected = len(r['conflicts']) > 0
        if c['label_conflict'] and detected: htp += 1
        elif c['label_conflict']: hfn += 1
        elif detected: hfp += 1
        else: htn += 1
        holdout_results.append(dict(case_id=c['case_id'], label_conflict=c['label_conflict'],
                                    detected=detected, note=c['note'],
                                    observations=c['observations'], **r))
    prec = tp / (tp + fp) if tp + fp else 0
    rec = tp / (tp + fn) if tp + fn else 0
    summary = dict(cases=len(C), tp=tp, fp=fp, fn=fn, tn=tn,
                   precision=round(prec, 4), recall=round(rec, 4),
                   observations_total=len(O),
                   parallel_presentation='all cases keep observations[] parallel; recommended is advisory only',
                   missing_signal_cases=sum(1 for r in results if r['missing']),
                   holdout=dict(cases=len(H), tp=htp, fp=hfp, fn=hfn, tn=htn,
                                precision=round(htp/(htp+hfp),4) if htp+hfp else 0,
                                recall=round(htp/(htp+hfn),4) if htp+hfn else 0))
    json.dump(dict(summary=summary, results=results, holdout_results=holdout_results),
              open(os.path.join(OUT, 'results.json'), 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(summary, ensure_ascii=False))
    for r in results:
        mark = 'OK ' if r['detected'] == r['label_conflict'] else 'MISS'
        print(mark, r['case_id'], 'label', r['label_conflict'], 'detected', r['detected'],
              [x['type'] for x in r['conflicts']], r['missing'], 'verdict', r['verdict'],
              'rec', (r['recommended'] or {}).get('source'))
    for r in holdout_results:
        mark = 'OK ' if r['detected'] == r['label_conflict'] else 'MISS'
        print('HOLD', mark, r['case_id'], [x['type'] for x in r['conflicts']], r['missing'], r['verdict'])

if __name__ == '__main__':
    main()
