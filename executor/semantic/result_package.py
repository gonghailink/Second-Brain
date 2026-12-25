#!/usr/bin/env python3
"""Meaning-engine retrieval cell 6: unified result package.

Integrates, local only:
  leg 1 translation gateway (cell 3 concepts/variants, 13 languages)
  leg 2 inverted index retrieval (cell 4, semantics = cell 3)
  leg 3 cross-source conflict/freshness arbitration (cell 5, bawei)
into one package contract:

  {query, query_lang, concepts, results[], legs_status{},
   observations[], conflicts[], missing[], verdict, recommended,
   latency_ms}

Missing signal is explicit, never padded. Conflicting observations stay
parallel; recommended is advisory with bawei scores. Embedding leg is
DEGRADED (channel down since 2026-12-20) and gw/Aladdin legs are not
connected -- both stated in legs_status, never faked as ok.
"""
import json, os, re, sys, time

BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
for _d in ('semantic-retrieval-inverted-index-20261225',
           'semantic-retrieval-arbitration-20261225'):
    sys.path.insert(0, os.path.join(BASE, _d))
import inverted_gateway as ig
import arbitration as arb
g2, g3 = ig.g2, ig.g3

# concept -> arbitration metric registry (cell 5 observation metrics)
CONCEPT_METRIC = {
    'population': 'population_total',
    'unemployment': 'unemployment_rate',
    'life_expectancy': 'life_expectancy',
    'gdp': 'gdp_current_usd',
    'renewable_electricity': 'renewable_electricity_share',
}
ENTITY_ISO3 = {'germany': 'DEU', 'china': 'CHN', 'japan': 'JPN',
               'india': 'IND', 'usa': 'USA', 'france': 'FRA'}
# indicator concepts with no arbitration observation registry yet
UNREGISTERED = {'exports', 'inflation', 'mortality', 'capacity',
                'electricity_production', 'earthquake'}


class ResultPackageEngine:
    def __init__(self):
        t0 = time.perf_counter()
        self.idx = g3.build_index_cell3()
        self.eng = ig.IndexedGateway(self.idx)
        self.observations = arb.build_observations()
        self.build_s = round(time.perf_counter() - t0, 3)

    def _arbitration_leg(self, concepts, year):
        """Map gateway concepts to metric/entity/period, run cell-5
        arbitration on the matching true-fetched observations."""
        metric_concepts = [c for c in concepts if c in CONCEPT_METRIC]
        entities = [ENTITY_ISO3[c] for c in concepts if c in ENTITY_ISO3]
        unreg = [c for c in concepts if c in UNREGISTERED]
        missing = [f'no_arbitration_registry:{c}' for c in unreg]
        if not metric_concepts:
            return dict(status='not_applicable', observations=[],
                        conflicts=[], missing=missing, verdict=None,
                        recommended=None, bawei_scores={})
        if not entities:
            missing.append('entity_not_resolved_for_arbitration')
            return dict(status='no_entity', observations=[], conflicts=[],
                        missing=missing, verdict='pending',
                        recommended=None, bawei_scores={})
        metric = CONCEPT_METRIC[metric_concepts[0]]
        entity = entities[0]
        pool = arb.pick(self.observations, metric, entity)
        if not pool:
            missing.append(f'no_observation:{metric}@{entity}')
            return dict(status='no_observation', observations=[],
                        conflicts=[], missing=missing, verdict='pending',
                        recommended=None, bawei_scores={})
        if year:
            sel = [o for o in pool if o['period'] in (year, None)]
            dated = [o for o in sel if o['period'] is not None]
            if not dated:
                # asked period has no dated observation: arbitrate the
                # whole pool so missing_newer/stale fires explicitly
                sel = pool
        else:
            # no year asked: latest dated period per source + undated,
            # so cross-source comparison is same-period, not trend noise
            latest = {}
            for o in pool:
                if o['period'] is not None:
                    latest[o['source']] = max(latest.get(o['source'], 0),
                                               o['period'])
            sel = [o for o in pool if o['period'] is None
                   or o['period'] == latest.get(o['source'])]
        r = arb.arbitrate(sel, query_period=year)
        return dict(status='ok', metric=metric, entity=entity,
                    observations=sel, conflicts=r['conflicts'],
                    missing=missing + r['missing'], verdict=r['verdict'],
                    recommended=r['recommended'], reason=r['reason'],
                    bawei_scores=r['bawei_scores'])

    def search_package(self, query, k=10):
        t0 = time.perf_counter()
        res, lat, concepts, variants = self.eng.gateway_search(query, k)
        qlang = g3.detect_lang3(query)
        # \b fails between digit and CJK (both word chars): '2024年'
        years = re.findall(r'(?<!\d)(?:19|20)\d\d(?!\d)', query)
        year = int(years[0]) if years else None
        arb_leg = self._arbitration_leg(concepts, year)
        missing = list(arb_leg['missing'])
        if not concepts:
            missing.append('no_concepts_matched')
        if not res:
            missing.append('no_results')
        results = []
        for rank, r in enumerate(res, 1):
            results.append(dict(
                rank=rank, doc_id=r['doc_id'], source=r['source'],
                score=r['score'], reasons=r.get('reasons', []),
                struct_reasons=r.get('struct_reasons', []),
                matched_langs=r.get('matched_langs', []),
                matched_variants=r.get('matched_variants', []),
                evidence_lang=r.get('evidence_lang'),
                evidence_title_original=r.get('evidence_title_original'),
                entry_sha256=r.get('entry_sha256'),
                entries_file=r.get('entries_file'),
                catalogue_card_sha256=r.get('catalogue_card_sha256')))
        legs_status = dict(
            translation_gateway=dict(
                status='ok' if concepts else 'no_concept_match',
                query_lang=qlang, concepts=concepts,
                variant_langs=sorted(set(v['lang'] for v in variants)),
                variants=len(variants)),
            inverted_index=dict(
                status='ok', docs=len(self.idx.docs),
                sources=len(set(d['source'] for d in self.idx.docs)),
                retrieval_latency_ms=round(lat, 3)),
            arbitration=dict(
                status=arb_leg['status'],
                metric=arb_leg.get('metric'), entity=arb_leg.get('entity'),
                observations=len(arb_leg['observations']),
                conflicts=len(arb_leg['conflicts'])),
            embedding=dict(status='degraded',
                           note='NVIDIA embed DEGRADED since 2026-12-20; '
                                'no temporary model substituted'),
            gw_bus=dict(status='not_connected',
                        note='no gw register/ingest/retrieval door yet'),
            aladdin=dict(status='not_delivered',
                         note='local corpus only; chain not closed'))
        pkg = dict(
            query=query, query_lang=qlang, concepts=concepts,
            year=year, results=results, legs_status=legs_status,
            observations=arb_leg['observations'],
            conflicts=arb_leg['conflicts'], missing=missing,
            verdict=arb_leg['verdict'],
            recommended=arb_leg['recommended'],
            bawei_scores=arb_leg['bawei_scores'],
            latency_ms=round((time.perf_counter() - t0) * 1000, 3))
        return pkg


if __name__ == '__main__':
    eng = ResultPackageEngine()
    print('build_s', eng.build_s, 'docs', len(eng.idx.docs),
          'observations', len(eng.observations))
    for q in sys.argv[1:] or ['德国2024年人口有多少', '中国失业率',
                              '日本人能活多久', '绿电占比']:
        pkg = eng.search_package(q)
        print(json.dumps({kk: pkg[kk] for kk in
                          ('query', 'query_lang', 'concepts', 'verdict',
                           'missing', 'latency_ms')},
                         ensure_ascii=False),
              'conflicts', [c['type'] for c in pkg['conflicts']],
              'top3', [r['doc_id'] for r in pkg['results'][:3]],
              'rec', pkg['recommended'])
