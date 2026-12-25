#!/usr/bin/env python3
"""Meaning-engine retrieval cell 4: dictionary index + inverted index.

Local only. Semantics-preserving acceleration of cell 3
(multilingual_gateway3): same grown dictionary, same concept matching
rules, same BM25/fusion scoring, same variant weights, same structured
bonus/tier, same RRF fusion. Only the execution strategy changes:

1. Dictionary indexing: the 838 grown terms are indexed once --
   substring terms by leading n-gram, Latin token terms by stem and by
   exact term (for prefix lookup from query tokens). A query only
   verifies candidate entries, in original dictionary order, with the
   original predicate, so the first-hit-per-concept result is identical.
2. Document inverted index: body/title/id postings, year postings,
   exact-phrase trigram postings and title-trigram (fuzzy) postings.
   A variant search scores only the candidate union instead of all
   docs, with precomputed term frequencies / idf / lengths. Candidate
   generation is a superset of every doc that can score > 0 under the
   original rules (token, alias, exact phrase, fuzzy, year channels).
3. Structured-facet precomputation: concept_struct_match for every
   (doc, concept) pair is computed once at index build; structured
   channel membership is a set intersection over per-concept doc sets.

No machine translation, no embedding (channel DEGRADED), no gw/Aladdin.
"""
import collections, json, math, os, re, sys, time
BASE = os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT = os.path.dirname(os.path.abspath(__file__))
for _d in ('semantic-retrieval-baseline-20261225',
           'semantic-retrieval-multilingual-gateway-20261225',
           'semantic-retrieval-multilingual-gateway2-20261225',
           'semantic-retrieval-multilingual-gateway3-20261225'):
    sys.path.insert(0, os.path.join(BASE, _d))
import retrieval
from retrieval import Index, relevant
import multilingual_gateway as g1
import multilingual_gateway2 as g2
import multilingual_gateway3 as g3

_NONLATIN = re.compile(r'[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\uac00-\ud7a3]')
_SCRIPT_TERM = re.compile(
    r'[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7a3\u0400-\u04ff\u0600-\u06ff\u0900-\u097f]')


class IndexedGateway:
    def __init__(self, idx):
        t0 = time.perf_counter()
        self.idx = idx
        self.docs = idx.docs
        self.avgdl = idx.avgdl
        n = len(self.docs)
        # ---- document inverted index ----
        self.tf = []          # per doc: (body, title, id) Counters
        self.dl = []          # per doc: (body_dl, title_dl, id_dl)
        self.postings = [collections.defaultdict(list) for _ in range(3)]
        self.year_postings = collections.defaultdict(list)
        self.text_norm = []
        self.phrase_postings = collections.defaultdict(list)
        self.title_tri_postings = collections.defaultdict(list)
        self.evidence_lang = []
        for i, d in enumerate(self.docs):
            counters = []
            dls = []
            for f, key in enumerate(('tokens', 'title_tokens', 'id_tokens')):
                c = collections.Counter(d[key])
                counters.append(c)
                dl = sum(c.values()) or 1
                if f > 0:
                    dl = max(dl, self.avgdl)  # short-field inflation guard
                dls.append(dl)
                for tok in c:
                    self.postings[f][tok].append(i)  # contributions filled below
            self.tf.append(tuple(counters))
            self.dl.append(tuple(dls))
            for y in d['years']:
                self.year_postings[y].append(i)
            tn = retrieval.norm(d['text'])
            self.text_norm.append(tn)
            for tri in {tn[j:j + 3] for j in range(max(0, len(tn) - 2))}:
                self.phrase_postings[tri].append(i)
            for tri in d['title_trigrams']:
                self.title_tri_postings[tri].append(i)
            self.evidence_lang.append(g1.doc_lang(d))
        self.idf = {t: math.log(1 + (n - df + 0.5) / (df + 0.5))
                    for t, df in idx.df.items()}
        # Postings carry the exact per-(token, doc, field) BM25 contribution
        # (boost folded in with the original expression order), so query
        # scoring is pure accumulation in original query-token order.
        boosts = (1.0, 2.0, 3.0)
        contrib_postings = []
        for f in range(3):
            cp = {}
            for tok, docs_ in self.postings[f].items():
                idf = self.idf[tok]
                entries = []
                for i in docs_:
                    c = self.tf[i][f][tok]
                    dl = self.dl[i][f]
                    denom = c + 1.2 * (0.25 + 0.75 * dl / self.avgdl)
                    if f == 0:
                        entries.append((i, 1.0 * idf * (c * 2.2) / denom,
                                        0.45 * idf * (c * 2.2) / denom))
                    else:
                        entries.append((i, boosts[f] * idf * (c * 2.2) / denom))
                cp[tok] = entries
            contrib_postings.append(cp)
        self.postings = contrib_postings
        self.title_tri_len = [len(d['title_trigrams']) for d in self.docs]
        self.doc_source = [d['source'] for d in self.docs]
        # ---- structured facet precomputation ----
        self.struct = []      # per doc: concept -> (same, across, title)
        self.across_sets = {c: set() for c in g2.FACETS}
        for i, d in enumerate(self.docs):
            row = {}
            for c in g2.FACETS:
                m = g2.concept_struct_match(d, c)
                row[c] = m
                if m[1]:
                    self.across_sets[c].add(i)
            self.struct.append(row)
        # ---- dictionary index ----
        terms = g3.ensure_grown(idx)
        self.dict_entries = []   # (concept, lang, term, folded, alt, stem, kind)
        self.sub_index = collections.defaultdict(list)   # leading ngram -> seqs
        self.stem_index = collections.defaultdict(list)  # stem -> seqs
        self.prefix_index = collections.defaultdict(list)  # exact term -> seqs
        for concept, per in terms.items():
            for lang, ts in per.items():
                for t in ts:
                    ft = g3.fold(t)
                    if not ft:
                        continue
                    seq = len(self.dict_entries)
                    if g3._CJK.search(ft) or ' ' in ft or '-' in ft \
                            or _NONLATIN.search(ft):
                        alt = ft.replace('-', ' ')
                        self.dict_entries.append(
                            (concept, lang, t, ft, alt, None, 'sub'))
                        for pat in {ft, alt}:
                            key = pat[:3] if len(pat) >= 3 else pat
                            self.sub_index[key].append(seq)
                    else:
                        st = g3.stem(ft)
                        self.dict_entries.append(
                            (concept, lang, t, ft, None, st, 'tok'))
                        self.stem_index[st].append(seq)
                        if len(ft) >= 4:
                            self.prefix_index[ft].append(seq)
        # ---- compositional group index ----
        self.groups = {}
        for name, words in g3.GROUPS.items():
            subs, toks_, stems = [], set(), set()
            for w in words:
                fw = g3.fold(w)
                if g3._CJK.search(fw) or ' ' in fw:
                    subs.append(fw)
                else:
                    toks_.add(fw)
                    stems.add(g3.stem(fw))
            self.groups[name] = (subs, toks_, stems)
        # ---- alias expansion table (retrieval.expand, precomputed) ----
        self.alias = [(k, vs, k in retrieval.GEO)
                      for k, vs in retrieval.ALIAS.items()]
        self.canon_en_norm = {c: retrieval.norm(per['en'])
                              for c, per in g2.LEXICON.items() if 'en' in per}
        self.build_ms = (time.perf_counter() - t0) * 1000

    # ---------------------------------------------------------- dictionary --
    def _group_hit(self, name, fq, qtokens, qstems):
        subs, toks_, stems = self.groups[name]
        for fw in subs:
            if fw in fq:
                return True
        if toks_:
            for t, s in zip(qtokens, qstems):
                if t in toks_ or s in stems:
                    return True
                for j in range(1, len(t) + 1):
                    if t[:j] in toks_:
                        return True
        return False

    def match_concepts(self, q):
        fq = ' ' + g3.fold(q) + ' '
        qtokens = g3.toks3(q)
        qstems = [g3.stem(t) for t in qtokens]
        cand = set()
        # substring candidates via leading n-gram of each pattern
        for ln in (1, 2, 3):
            for j in range(len(fq) - ln + 1):
                hit = self.sub_index.get(fq[j:j + ln])
                if hit:
                    cand.update(hit)
        # token candidates via stem equality and term-is-prefix-of-token
        for t, s in zip(qtokens, qstems):
            hit = self.stem_index.get(s)
            if hit:
                cand.update(hit)
            for j in range(4, len(t) + 1):
                hit = self.prefix_index.get(t[:j])
                if hit:
                    cand.update(hit)
        found, have = [], set()
        for seq in sorted(cand):
            concept, lang, t, ft, alt, st, kind = self.dict_entries[seq]
            if concept in have:
                continue
            if kind == 'sub':
                ok = ft in fq or alt in fq
            else:
                ok = any(s == st or (len(ft) >= 4 and tok.startswith(ft))
                         for s, tok in zip(qstems, qtokens))
            if ok:
                found.append((concept, lang, t))
                have.add(concept)
        # found order must equal original dictionary scan order: candidates
        # were verified in seq order, but a concept whose first dictionary
        # entry is not a candidate can only be found via a later entry --
        # exactly as in the original scan. Concept order = order of first
        # matching entry, identical in both.
        for concept, groups in g3.PATTERNS:
            if concept in have:
                continue
            if all(self._group_hit(g, fq, qtokens, qstems) for g in groups):
                found.append((concept, 'pattern', '+'.join(groups)))
                have.add(concept)
        if 'population' not in have and have & g2.ENTITY_CONCEPTS \
                and not (have & g2.INDICATOR):
            if self._group_hit('people', fq, qtokens, qstems):
                found.append(('population', 'pattern', 'people+entity'))
        return found

    def variants(self, q):
        concepts = [c for c, _, _ in self.match_concepts(q)]
        years = re.findall(r'\b(?:19|20)\d\d\b', q)
        variants = [{'lang': g3.detect_lang3(q), 'query': q, 'kind': 'original'}]
        for lang in g2.LANGS:
            terms = [g2.LEXICON[c][lang] for c in concepts
                     if lang in g2.LEXICON[c]]
            if not terms:
                continue
            vq = ' '.join(terms + years)
            if lang == 'en':
                codes = [g2.ENTITY_CODES[c] for c in concepts
                         if c in g2.ENTITY_CODES]
                if codes:
                    vq = vq + ' ' + ' '.join(codes)
            if g2.norm(vq) != g2.norm(q):
                variants.append({'lang': lang, 'query': vq, 'kind': 'translated'})
        return concepts, variants

    # ------------------------------------------------------------- scoring --
    def _expand(self, q):
        qn = retrieval.norm(q)
        extra = []
        for k, vs, is_geo in self.alias:
            if k in qn and not is_geo:
                extra += vs
            for v in vs:
                if v in qn:
                    extra.append(k)
        return extra

    def _bm25(self, qtokens, i, field=0, boost=1.0):
        tf = self.tf[i][field]
        dl = self.dl[i][field]
        s = 0.0
        for t in qtokens:
            c = tf.get(t)
            if not c:
                continue
            s += boost * self.idf[t] * (c * 2.2) / \
                (c + 1.2 * (0.25 + 0.75 * dl / self.avgdl))
        return s

    def search(self, q, mode='fusion', k=10):
        t0 = time.perf_counter()
        qt = g3.toks3(q)
        years = re.findall(r'\b(?:19|20)\d\d\b', q)
        et = []
        if mode == 'fusion':
            for e in self._expand(q):
                et += g3.toks3(e)
        n = len(self.docs)
        body = [0.0] * n
        title_s = [0.0] * n
        id_s = [0.0] * n
        alias_s = [0.0] * n
        touched = set()
        # Accumulate in original query-token order (duplicates included),
        # so per-doc float sums match the original BM25 loop exactly.
        for t in qt:
            for i, contrib, _alias in self.postings[0].get(t, ()):
                body[i] += contrib
                touched.add(i)
            if mode == 'fusion':
                for i, contrib in self.postings[1].get(t, ()):
                    title_s[i] += contrib
                    touched.add(i)
                for i, contrib in self.postings[2].get(t, ()):
                    id_s[i] += contrib
                    touched.add(i)
        phrase = retrieval.norm(q).strip()
        fuzzy_pass = {}
        if mode == 'fusion':
            for t in et:
                for i, _contrib, alias_contrib in self.postings[0].get(t, ()):
                    alias_s[i] += alias_contrib
                    touched.add(i)
            for y in set(years):
                touched.update(self.year_postings.get(y, ()))
            if phrase:
                if len(phrase) >= 3:
                    lists = [self.phrase_postings.get(phrase[j:j + 3])
                             for j in range(len(phrase) - 2)]
                    if all(lists):
                        touched.update(min(lists, key=len))
                else:
                    touched.update(range(n))
            nq = retrieval.norm(q)
            qg = {nq[j:j + 3] for j in range(max(0, len(nq) - 2))}
            if qg:
                # Fuzzy channel via trigram-overlap counting: only docs
                # whose Jaccard can pass 0.25 become candidates.
                inter = {}
                for tri in qg:
                    for i in self.title_tri_postings.get(tri, ()):
                        inter[i] = inter.get(i, 0) + 1
                qn = len(qg)
                for i, c in inter.items():
                    jac = c / (qn + self.title_tri_len[i] - c)
                    if jac > 0.25:
                        fuzzy_pass[i] = jac
                        touched.add(i)
        scored = []
        for i in sorted(touched):
            d = self.docs[i]
            s = body[i]
            reasons = []
            if s > 0:
                reasons.append('bm25')
            if mode == 'fusion':
                if title_s[i]:
                    s += title_s[i]
                    reasons.append('title_field')
                if id_s[i]:
                    s += id_s[i]
                    reasons.append('entity_id_field')
                if et and alias_s[i]:
                    s += alias_s[i]
                    reasons.append('alias_synonym_zh_en')
                if phrase and phrase in self.text_norm[i]:
                    s += 3.0
                    reasons.append('exact_phrase')
                if s == 0 and i in fuzzy_pass:
                    s += fuzzy_pass[i] * 2
                    reasons.append('fuzzy_trigram')
                for y in years:
                    if y in d['years']:
                        s += 1.5
                        reasons.append('time_match')
                    elif d['years']:
                        s *= 0.55
                        reasons.append('time_mismatch_penalty')
            if s > 0:
                scored.append((s, i, reasons))
        scored.sort(key=lambda x: -x[0])
        if mode == 'fusion':
            out, seen, pool = [], {}, scored[:60]
            while pool and len(out) < k:
                # manual max: first maximal element wins, as with max()
                best_j, best_val = 0, None
                denom_cache = {}
                for j, (s, i, _r) in enumerate(pool):
                    src = self.doc_source[i]
                    denom = denom_cache.get(src)
                    if denom is None:
                        denom = 1 + 0.12 * max(0, seen.get(src, 0) - 2)
                        denom_cache[src] = denom
                    val = s / denom
                    if best_val is None or val > best_val:
                        best_val, best_j = val, j
                best = pool.pop(best_j)
                out.append(best)
                src = self.doc_source[best[1]]
                seen[src] = seen.get(src, 0) + 1
            scored = out
        else:
            scored = scored[:k]
        lat = (time.perf_counter() - t0) * 1000
        return [dict(doc_id=self.docs[i]['doc_id'],
                     source=self.docs[i]['source'], score=round(s, 4),
                     reasons=r, entry_sha256=self.docs[i]['entry_sha'],
                     entries_file=self.docs[i]['entries_file'],
                     catalogue_card_sha256=self.docs[i]['catalogue_card_sha256'],
                     title=self.docs[i]['title'][:160])
                for s, i, r in scored], lat

    # ------------------------------------------------------ structured layer --
    def struct_bonus(self, i, concepts, years):
        b, reasons, matched = 0.0, [], 0
        row = self.struct[i]
        for c in concepts:
            same, across, title_hit = row.get(c, (False, False, False))
            if across:
                matched += 1
            if same:
                b += 0.006
                reasons.append(c + ':struct_same_field')
            elif across:
                b += 0.003
                reasons.append(c + ':struct_across_fields')
            if c in g2.INDICATOR and title_hit:
                b += 0.004
                reasons.append(c + ':indicator_title')
        if concepts:
            b *= (matched / len(concepts)) ** 2
        for y in years:
            if y in self.docs[i]['years']:
                b += 0.002 * (matched / len(concepts) if concepts else 1)
                reasons.append('year_match')
        for qc in [c for c in concepts if c in g2.ENTITY_CONCEPTS]:
            if row.get(qc, (False, False, False))[1]:
                continue
            for other in g2.ENTITY_CONCEPTS - {qc}:
                if self.struct[i].get(other, (False, False, False))[1]:
                    b -= 0.004
                    reasons.append('entity_mismatch:' + other)
                    break
        return b * g2.BONUS_SCALE, reasons

    # ------------------------------------------------------------ gateway --
    def gateway_search(self, q, k=10):
        t0 = time.perf_counter()
        concepts, variants = self.variants(q)
        qlang = g3.detect_lang3(q)
        years = re.findall(r'\b(?:19|20)\d\d\b', q)
        fused = {}
        for v in variants:
            if v['kind'] == 'original':
                w = 1.6 if qlang in ('zh', 'en') else 1.2
            else:
                w = 1.0 if v['lang'] == 'en' else 0.7 if v['lang'] == 'zh' else 0.35
                w *= g2.TIER_FACTOR[g2.SPEAKER_TIER[v['lang']]]
                if qlang in ('zh', 'en'):
                    w *= 0.6
            search_q = ' '.join(t for t in v['query'].split()
                                if g2.norm(t) not in g2.STOP)
            mode = 'fusion' if v['kind'] == 'original' \
                or v['lang'] in ('en', 'zh') else 'baseline'
            res, _ = self.search(search_q, mode, 20)
            script_terms = [g2.norm(t) for t in v['query'].split()
                            if _SCRIPT_TERM.search(t) and len(t) >= 2]
            for rank, r in enumerate(res, 1):
                i = self._doc_pos[r['doc_id']]
                factor = 1.0
                if script_terms and v['lang'] in g2.NON_LATIN:
                    ok = any(t in self.text_norm[i] for t in script_terms)
                    if not ok:
                        ok = any(self.canon_en_norm[c] in self.text_norm[i]
                                 for c in concepts if c in self.canon_en_norm)
                    if not ok:
                        factor = 0.25
                slot = fused.setdefault(r['doc_id'],
                                        {'rrf': 0.0, 'base': r, 'pos': i,
                                         'matched_langs': [],
                                         'matched_variants': []})
                slot['rrf'] += w * factor / (60 + rank)
                if v['lang'] not in slot['matched_langs']:
                    slot['matched_langs'].append(v['lang'])
                slot['matched_variants'].append(
                    {'lang': v['lang'], 'query': v['query'], 'rank': rank})
        if concepts:
            sets = [self.across_sets.get(c, set()) for c in concepts]
            cand = set.intersection(*sets) if sets else set()
            cands = [(self.struct_bonus(i, concepts, years)[0], i)
                     for i in sorted(cand)]
            cands.sort(key=lambda x: -x[0])
            for rank, (b, i) in enumerate(cands[:20], 1):
                d = self.docs[i]
                if d['doc_id'] not in fused:
                    base = dict(doc_id=d['doc_id'], source=d['source'],
                                score=0.0, reasons=['structured_channel'],
                                entry_sha256=d['entry_sha'],
                                entries_file=d['entries_file'],
                                catalogue_card_sha256=d['catalogue_card_sha256'],
                                title=d['title'][:160])
                    fused[d['doc_id']] = {'rrf': 0.8 / (60 + rank),
                                          'base': base, 'pos': i,
                                          'matched_langs': [],
                                          'matched_variants': []}
        for slot in fused.values():
            b, reasons = self.struct_bonus(slot['pos'], concepts, years)
            slot['rrf'] += b
            slot['struct_reasons'] = reasons
        for slot in fused.values():
            i = slot['pos']
            tier = 1 if concepts and all(
                self.struct[i].get(c, (False, False, False))[1]
                for c in concepts) and all(
                y in self.docs[i]['years'] for y in years) else 0
            slot['tier'] = tier
            if tier:
                slot['struct_reasons'] = slot.get('struct_reasons', []) + \
                    ['structured_tier']
        ranked = sorted(fused.values(),
                        key=lambda x: (-x['tier'], -x['rrf']))[:k]
        out = []
        for slot in ranked:
            r = dict(slot['base'])
            r['score'] = round(slot['rrf'], 6)
            r['matched_langs'] = slot['matched_langs']
            r['matched_variants'] = slot['matched_variants']
            r['struct_reasons'] = slot['struct_reasons']
            r['evidence_lang'] = self.evidence_lang[slot['pos']]
            r['evidence_title_original'] = self.docs[slot['pos']]['title'][:160]
            out.append(r)
        lat = (time.perf_counter() - t0) * 1000
        return out, lat, concepts, variants

    @property
    def _doc_pos(self):
        if not hasattr(self, '_pos_cache'):
            self._pos_cache = {d['doc_id']: i
                               for i, d in enumerate(self.docs)}
        return self._pos_cache

    def stats(self):
        return dict(
            docs=len(self.docs),
            dict_entries=len(self.dict_entries),
            sub_index_keys=len(self.sub_index),
            stem_index_keys=len(self.stem_index),
            prefix_index_keys=len(self.prefix_index),
            postings_terms=[len(p) for p in self.postings],
            postings_entries=[sum(len(v) for v in p.values())
                              for p in self.postings],
            phrase_trigram_keys=len(self.phrase_postings),
            phrase_postings_entries=sum(len(v)
                                        for v in self.phrase_postings.values()),
            title_trigram_keys=len(self.title_tri_postings),
            struct_pairs=len(self.docs) * len(g2.FACETS),
            build_ms=round(self.build_ms, 2))


def score(engine_search, idx, queries):
    """Same metrics as g2.score, relevance cached per spec."""
    rows, lat, rel_cache = [], [], {}
    for item in queries:
        key = json.dumps(item['spec'], sort_keys=True)
        if key not in rel_cache:
            rel_cache[key] = set(relevant(idx, item['spec']))
        rel = rel_cache[key]
        res, l, concepts, variants = engine_search(item['query'], 10)
        lat.append(l)
        ids = [r['doc_id'] for r in res]
        hit5 = len(set(ids[:5]) & rel)
        hit10 = len(set(ids[:10]) & rel)
        rr = next((1 / i for i, x in enumerate(ids, 1) if x in rel), 0)
        rows.append(dict(intent=item['intent'], lang=item['lang'],
                         query=item['query'], concepts=concepts,
                         relevant=len(rel),
                         recall5=round(hit5 / max(1, min(5, len(rel))), 4)
                         if rel else None,
                         recall10=round(hit10 / max(1, min(10, len(rel))), 4)
                         if rel else None,
                         precision5=round(hit5 / 5, 4), rr=round(rr, 4),
                         top5=ids[:5], top10=ids,
                         sources_top5=sorted(set(r['source']
                                                 for r in res[:5]))))

    def agg(rs):
        return dict(n=len(rs),
                    recall5=round(sum(r['recall5'] or 0 for r in rs) / len(rs), 4),
                    recall10=round(sum(r['recall10'] or 0 for r in rs) / len(rs), 4),
                    precision5=round(sum(r['precision5'] for r in rs) / len(rs), 4),
                    mrr=round(sum(r['rr'] for r in rs) / len(rs), 4),
                    avg_sources_top5=round(
                        sum(len(r['sources_top5']) for r in rs) / len(rs), 2))
    langs = sorted(set(r['lang'] for r in rows),
                   key=lambda x: g2.LANGS.index(x) if x in g2.LANGS else 99)
    return dict(overall=agg(rows),
                by_lang={lang: agg([r for r in rows if r['lang'] == lang])
                         for lang in langs},
                by_intent={i: agg([r for r in rows if r['intent'] == i])
                           for i in sorted(set(r['intent'] for r in rows))},
                latency_ms_avg=round(sum(lat) / len(lat), 3),
                latency_ms_max=round(max(lat), 3), rows=rows)
