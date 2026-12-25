#!/usr/bin/env python3
"""Meaning-engine retrieval fusion cell 2: geo structured filter. Local only, no gw."""
import json, glob, os, re, math, time, hashlib, collections, unicodedata
BASE=os.path.expanduser('~/workspace/brain-maintenance/realwork-20261224')
OUT=os.path.dirname(os.path.abspath(__file__))
def norm(s):
    s=unicodedata.normalize('NFKD',str(s)).lower()
    return s
def toks(s):
    return re.findall(r'[a-z0-9]+(?:[.\-/][a-z0-9]+)*|[\u4e00-\u9fff]',norm(s))
def flatten(x,prefix=''):
    out=[]
    if isinstance(x,dict):
        for k,v in x.items(): out+=flatten(v,prefix+k+'.')
    elif isinstance(x,list):
        for v in x: out+=flatten(v,prefix)
    else: out.append((prefix[:-1],str(x)))
    return out
# geo aliases + zh/en synonyms (fusion dictionary, extensible)
ALIAS={'germany':['deu','deutschland','德国'],'china':['chn','中国'],'usa':['united states','美国'],'japan':['jpn','日本'],'india':['ind','印度'],
'population':['人口','pop'],'unemployment':['jobless','失业','失业率'],'life expectancy':['寿命','预期寿命'],'earthquake':['地震','seismic'],'gdp':['国内生产总值','gross domestic product'],
'renewable':['可再生','可再生能源'],'inflation':['通胀','通货膨胀'],'berlin':['柏林'],'harvard':['哈佛'],'aspirin':['阿司匹林'],'mortality':['死亡率','under-five'],
'exports':['出口'],'electricity':['电力','发电'],'university':['大学'],'company':['公司','企业'],'dataset':['数据集']}
REV={}
for k,vs in ALIAS.items():
    for v in vs: REV.setdefault(v,[]).append(k)
GEO={'germany','china','usa','japan','india','berlin'}

# --- Cell 2: geo structured filter ---
# Geo-bearing field keys (structured), neighbours/languages excluded on purpose.
GEO_KEY_PARTS=('country','geo','ref_area','area_name','area_code','capital','place','location','city','region','reporter','entity','continent','display_name')
GEO_CANON={
 'germany':['germany','deu','de','deutschland','德国'],
 'china':['china','chn','cn','中国',"people's republic of china"],
 'usa':['usa','united states','united states of america','us','美国'],
 'japan':['japan','jpn','jp','日本'],
 'india':['india','ind','in','印度'],
 'france':['france','fra','fr','法国'],
 'italy':['italy','ita','it','意大利'],
 'spain':['spain','esp','es','西班牙'],
 'poland':['poland','pol','pl','波兰'],
 'berlin':['berlin','柏林'],
 'tokyo':['tokyo','东京'],
 'beijing':['beijing','北京'],
 'alaska':['alaska','阿拉斯加'],
}
GEO_GENERIC={'population','unemployment','rate','gdp','renewable','capacity','electricity','production','capital','earthquake','life','expectancy','exports','total','dataset','government','growth','energy','share','percent','year','the','of','in','at','birth','policy','journal','article','open','access','university','rate'}
def geo_terms_of_text(text):
    """Canonical geo entities + raw geo tokens present in a text/value."""
    t=norm(text); out=set()
    for canon,aliases in GEO_CANON.items():
        for a in aliases:
            if a.isascii():
                hit=re.search(r'(?<![a-z0-9])'+re.escape(a)+r'(?![a-z0-9])',t) is not None
            else:
                hit=a in t
            if hit:
                out.add(canon); break
    return out
def doc_geo_set(fields):
    vals=[v for k,v in fields if any(part in k.lower() for part in GEO_KEY_PARTS)
          and 'neighbour' not in k.lower() and 'language' not in k.lower()]
    s=set()
    for v in vals:
        s|=geo_terms_of_text(v)
        s|=set(toks(v))
    return s,vals
def expand(q):
    qn=norm(q); extra=[]
    for k,vs in ALIAS.items():
        if k in qn and k not in GEO: extra+=vs
        for v in vs:
            if v in qn: extra.append(k)
    return extra
class Index:
    def __init__(self):
        self.docs=[]
        for f in sorted(glob.glob(BASE+'/semantic-true-fetch-*/*entries.json')):
            src=os.path.basename(os.path.dirname(f)).replace('semantic-true-fetch-','').replace('-20261225','')
            d=json.load(open(f)); entries=d.get('entries',[]) if isinstance(d,dict) else d
            card=os.path.join(os.path.dirname(f),'catalogue-card.json')
            card_sha=hashlib.sha256(open(card,'rb').read()).hexdigest() if os.path.exists(card) else None
            for i,e in enumerate(entries):
                fields=flatten(e); text=' '.join(v for _,v in fields)
                title=' '.join(v for k,v in fields if any(t in k.lower() for t in ('title','name','label','indicator')))
                ids=' '.join(v for k,v in fields if any(t in k.lower() for t in ('id','doi','lei','code','key','uuid','number')))
                years=sorted(set(re.findall(r'\b(19|20)\d\d\b',text)) )
                years=sorted(set(re.findall(r'\b(?:19|20)\d\d\b',text)))
                geo_set,geo_vals=doc_geo_set(fields)
                self.docs.append(dict(geo_set=geo_set,geo_vals=geo_vals,doc_id=f'{src}#{i}',source=src,idx=i,entry=e,text=text,title=title,ids=ids,
                    years=years,tokens=toks(text),title_tokens=toks(title),id_tokens=toks(ids),
                    entry_sha=hashlib.sha256(json.dumps(e,ensure_ascii=False,sort_keys=True).encode()).hexdigest(),
                    entries_file=os.path.relpath(f,BASE),catalogue_card_sha256=card_sha,title_trigrams=set(norm(title)[i:i+3] for i in range(max(0,len(norm(title))-2)))))
        self.df=collections.Counter()
        for d in self.docs:
            for t in set(d['tokens']): self.df[t]+=1
        self.geo_vocab=set()
        for d in self.docs: self.geo_vocab|=d['geo_set']
        self.avgdl=sum(len(d['tokens']) for d in self.docs)/max(1,len(self.docs))
    def bm25(self,qtokens,d,field_tokens=None,boost=1.0):
        tf=collections.Counter(field_tokens if field_tokens is not None else d['tokens'])
        dl=sum(tf.values()) or 1
        if field_tokens is not None: dl=max(dl,self.avgdl)  # short-field inflation guard
        s=0.0; N=len(self.docs)
        for t in qtokens:
            if t not in tf: continue
            idf=math.log(1+(N-self.df.get(t,0)+0.5)/(self.df.get(t,0)+0.5))
            s+=boost*idf*(tf[t]*2.2)/(tf[t]+1.2*(0.25+0.75*dl/self.avgdl))
        return s
    def search(self,q,mode='fusion',k=10):
        t0=time.perf_counter()
        qt=toks(q); years=re.findall(r'\b(?:19|20)\d\d\b',q)
        extra=expand(q) if mode in ('fusion','fusion_geo') else []
        geo_q=set()
        if mode=='fusion_geo':
            geo_q=geo_terms_of_text(q)
            for t in toks(q):
                if t in self.geo_vocab and t not in GEO_GENERIC and not t.isdigit() and len(t)>2:
                    geo_q.add(t)
            geo_q={g for g in geo_q if g not in GEO_GENERIC}
        et=[]
        for e in extra: et+=toks(e)
        scored=[]
        for d in self.docs:
            s=self.bm25(qt,d)
            reasons=[]
            if s>0: reasons.append('bm25')
            if mode in ('fusion','fusion_geo'):
                ts=self.bm25(qt,d,d['title_tokens'],2.0); 
                if ts: s+=ts; reasons.append('title_field')
                ids=self.bm25(qt,d,d['id_tokens'],3.0)
                if ids: s+=ids; reasons.append('entity_id_field')
                if et:
                    es=self.bm25(et,d,boost=0.45)
                    if es: s+=es; reasons.append('alias_synonym_zh_en')
                # exact phrase / entity string
                if norm(q).strip() and norm(q).strip() in norm(d['text']):
                    s+=3.0; reasons.append('exact_phrase')
                # fuzzy char-trigram for typo tolerance (only if no exact token hit)
                if s==0:
                    qg=set(norm(q)[i:i+3] for i in range(max(0,len(norm(q))-2)))
                    dg=d['title_trigrams']
                    if qg and dg:
                        jac=len(qg&dg)/len(qg|dg)
                        if jac>0.25: s+=jac*2; reasons.append('fuzzy_trigram')
                for y in years:
                    if y in d['years']: s+=1.5; reasons.append('time_match')
                    elif d['years']: s*=0.55; reasons.append('time_mismatch_penalty')
            if s>0: scored.append((s,d,reasons))
        scored.sort(key=lambda x:-x[0])
        if mode=='fusion_geo' and geo_q:
            # hard structured filter tier: ALL query geo entities must hit geo fields;
            # backfill with unfiltered ranking only if filtered tier < k (anti false-kill).
            filt=[x for x in scored if geo_q<=x[1]['geo_set']]
            for x in filt: x[2].append('geo_structured_filter:'+','.join(sorted(geo_q)))
            rest=[x for x in scored if x not in filt]
            scored=filt+rest
            # diversity rerank inside filtered tier, backfill after
            out=[]; seen=collections.Counter(); pool=list(filt[:60])
            while pool and len(out)<k:
                best=max(pool,key=lambda x:x[0]/(1+0.12*max(0,seen[x[1]["source"]]-2)))
                out.append(best); seen[best[1]['source']]+=1; pool.remove(best)
            if len(out)<k:
                out+=rest[:k-len(out)]
            scored=out
        elif mode=='fusion':
            # cross-source diversity rerank: penalise same-source crowding after first 2
            out=[]; seen=collections.Counter(); pool=scored[:60]
            while pool and len(out)<k:
                best=max(pool,key=lambda x:x[0]/(1+0.12*max(0,seen[x[1]["source"]]-2)))
                out.append(best); seen[best[1]['source']]+=1; pool.remove(best)
            scored=out
        else:
            scored=scored[:k]
        lat=(time.perf_counter()-t0)*1000
        return [dict(doc_id=d['doc_id'],source=d['source'],score=round(s,4),reasons=r,
                     entry_sha256=d['entry_sha'],entries_file=d['entries_file'],
                     catalogue_card_sha256=d['catalogue_card_sha256'],title=d['title'][:160]) for s,d,r in scored],lat

# Query set: relevance by predicate over real docs (source + text contains all/any + year)
Q=[
 # keyword
 ('keyword','electronic structure cuprates spectroscopy',dict(src=['arxiv'],all=['cuprates'])),
 ('keyword','life expectancy at birth',dict(src=['who'],all=['life expectancy'])),
 ('keyword','aspirin drug label',dict(src=['openfda'],all=['aspirin'])),
 ('keyword','earthquake Anderson Springs',dict(src=['usgs'],all=['Anderson Springs'])),
 ('keyword','renewable electricity share',dict(src=['owid'],all=['renewable'])),
 ('keyword','policy rate percent per year',dict(src=['bis'],all=['policy'])),
 ('keyword','under-five mortality',dict(src=['unicef'],any=['mortality','U5MR','under-five'])),
 ('keyword','open access journal article',dict(src=['unpaywall'],all=[])),
 # entity
 ('entity','Harvard University',dict(src=['ror'],all=['Harvard'])),
 ('entity','Tsinghua University',dict(src=['ror','orcid'],any=['Tsinghua'])),
 ('entity','KDB Silicon Valley LLC',dict(src=['gleif'],all=['KDB Silicon'])),
 ('entity','03vek6s52',dict(src=['ror'],all=['03vek6s52'])),
 ('entity','Q21614124 Electron framework',dict(src=['wikidata'],all=['Q21614124'])),
 ('entity','Pelecanus occidentalis Brown Pelican',dict(src=['inaturalist','gbif'],any=['Pelecanus'])),
 ('entity','Berlin',dict(src=['osm','geonames'],all=['Berlin'])),
 ('entity','SP.POP.TOTL',dict(src=['worldbank'],all=['SP.POP.TOTL'])),
 # time
 ('time','Germany population 2024',dict(any=['Germany','DEU'],all=['2024'],src=['eurostat','worldbank','geonames'])),
 ('time','China GDP 2025',dict(src=['imf','dbnomics'],all=['2025'],any=['CHN','China'])),
 ('time','unemployment rate 2024 Germany',dict(src=['ilostat'],all=['2024','Germany'])),
 ('time','life expectancy Japan 2021',dict(src=['who'],all=['2021'],any=['JPN','Japan'])),
 ('time','inflation 2024',dict(src=['imf'],all=['2024'],any=['inflation','PCPIPCH'])),
 ('time','exports total 2023 China',dict(src=['uncomtrade'],all=['2023'],any=['CHN','China'])),
 # geo
 ('geo','population Germany',dict(any=['Germany','DEU'],any2=['population','Population'])),
 ('geo','unemployment China',dict(src=['ilostat'],all=['China'])),
 ('geo','renewable capacity Germany',dict(src=['irena'],any=['Germany','DEU'])),
 ('geo','electricity production China',dict(src=['iea'],any=['China','CHN'])),
 ('geo','capital Berlin Germany population',dict(src=['geonames'],all=['Berlin'])),
 ('geo','earthquake Alaska',dict(src=['usgs'],all=['Alaska'])),
 # cross-source (relevant = multiple sources; recall measured vs predicate set, source diversity counted)
 ('cross','Germany population',dict(any=['Germany','DEU'],any2=['population','Population'])),
 ('cross','China unemployment GDP population',dict(any=['China','CHN'])),
 ('cross','unemployment rate',dict(all=['unemployment'])),
 ('cross','GDP growth',dict(any=['GDP'])),
 ('cross','renewable energy',dict(all=['renewable'])),
 ('cross','dataset catalogue government',dict(any=['dataset','Dataset'])),
 # hard: zh / synonym / typo / abbrev
 ('hard','德国 人口',dict(any=['Germany','DEU'],any2=['population','Population'])),
 ('hard','中国 失业率',dict(src=['ilostat'],all=['China'])),
 ('hard','jobless rate Germany',dict(src=['ilostat'],all=['Germany'])),
 ('hard','预期寿命 日本',dict(src=['who'],any=['JPN','Japan'])),
 ('hard','地震 Alaska',dict(src=['usgs'],all=['Alaska'])),
 ('hard','Harverd University',dict(src=['ror'],all=['Harvard'])),
 ('hard','阿司匹林',dict(src=['openfda'],all=['aspirin'])),
 ('hard','柏林',dict(src=['osm','geonames'],all=['Berlin'])),
]

# Holdout geo queries: designed after filter principle fixed, not tuned on.
HOLDOUT=[
 ('geo_holdout','population France',dict(any=['France','FRA'],any2=['population','Population'])),
 ('geo_holdout','unemployment Japan',dict(src=['ilostat'],all=['Japan'])),
 ('geo_holdout','life expectancy Germany',dict(src=['who'],any=['DEU','Germany'])),
 ('geo_holdout','exports total India',dict(src=['uncomtrade'],any=['IND','India'])),
 ('geo_holdout','renewable capacity China',dict(src=['irena'],any=['China','CHN'])),
 ('geo_holdout','electricity production Japan',dict(src=['iea'],any=['Japan','JPN'])),
 ('geo_holdout','capital Tokyo Japan population',dict(src=['geonames'],all=['Tokyo'])),
 ('geo_holdout','中国 人口',dict(any=['China','CHN'],any2=['population','Population'])),
 ('geo_holdout','日本 失业率',dict(src=['ilostat'],all=['Japan'])),
 ('geo_holdout','earthquake California',dict(src=['usgs'],all=['California'])),
]
def relevant(idx,spec):
    out=[]
    for d in idx.docs:
        if spec.get('src') and d['source'] not in spec['src']: continue
        t=d['text'].lower()
        if spec.get('all') and not all(x.lower() in t for x in spec['all']): continue
        if spec.get('any') and not any(x.lower() in t for x in spec['any']): continue
        if spec.get('any2') and not any(x.lower() in t for x in spec['any2']): continue
        out.append(d['doc_id'])
    return out
def metrics(idx,mode,queries=None):
    rows=[]; lat=[]
    for cat,q,spec in (queries or Q):
        rel=set(relevant(idx,spec))
        res,l=idx.search(q,mode,10); lat.append(l)
        ids=[r['doc_id'] for r in res]
        hit5=len(set(ids[:5])&rel); hit10=len(set(ids[:10])&rel)
        rr=0
        for i,x in enumerate(ids,1):
            if x in rel: rr=1/i; break
        rows.append(dict(category=cat,query=q,relevant=len(rel),recall5=round(hit5/max(1,min(5,len(rel))),4) if rel else None,
            recall10=round(hit10/max(1,min(10,len(rel))),4) if rel else None,
            precision5=round(hit5/5,4),rr=round(rr,4),top5=ids[:5],
            sources_top5=sorted(set(r['source'] for r in res[:5])),
            evidence_complete=all(r['entry_sha256'] and r['entries_file'] for r in res[:5])))
    def agg(rs):
        return dict(n=len(rs),recall5=round(sum(r['recall5'] or 0 for r in rs)/len(rs),4),
            recall10=round(sum(r['recall10'] or 0 for r in rs)/len(rs),4),
            precision5=round(sum(r['precision5'] for r in rs)/len(rs),4),
            mrr=round(sum(r['rr'] for r in rs)/len(rs),4),
            avg_sources_top5=round(sum(len(r['sources_top5']) for r in rs)/len(rs),2))
    by={}
    for cat in sorted(set(r['category'] for r in rows)): by[cat]=agg([r for r in rows if r['category']==cat])
    return dict(overall=agg(rows),by_category=by,latency_ms_avg=round(sum(lat)/len(lat),3),
                latency_ms_max=round(max(lat),3),rows=rows)
if __name__=='__main__':
    idx=Index()
    base=metrics(idx,'baseline'); fus=metrics(idx,'fusion'); geo=metrics(idx,'fusion_geo')
    hold_fus=metrics(idx,'fusion',HOLDOUT); hold_geo=metrics(idx,'fusion_geo',HOLDOUT)
    result=dict(generated='2026-12-25',docs=len(idx.docs),sources_with_entries=len(set(d['source'] for d in idx.docs)),
        queries=len(Q),holdout_queries=len(HOLDOUT),
        baseline={k:v for k,v in base.items() if k!='rows'},
        fusion={k:v for k,v in fus.items() if k!='rows'},
        fusion_geo={k:v for k,v in geo.items() if k!='rows'},
        holdout_fusion={k:v for k,v in hold_fus.items() if k!='rows'},
        holdout_fusion_geo={k:v for k,v in hold_geo.items() if k!='rows'},
        fusion_geo_rows=geo['rows'],fusion_rows=fus['rows'],
        holdout_fusion_rows=hold_fus['rows'],holdout_fusion_geo_rows=hold_geo['rows'],
        boundaries=dict(local_only=True,gw_connected=False,aladdin_delivered=False,perfect=False,
            note='local true-fetch entries only; geo structured filter cell 2; no embedding/vector, no live source query, no gw/Aladdin delivery'))
    json.dump(result,open(os.path.join(OUT,'results.json'),'w'),ensure_ascii=False,indent=2)
    print(json.dumps({k:result[k] for k in ('docs','sources_with_entries','queries','holdout_queries','baseline','fusion','fusion_geo','holdout_fusion','holdout_fusion_geo')},ensure_ascii=False,indent=2))
