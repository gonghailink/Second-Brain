#!/usr/bin/env python3
"""Validate semantic retrieval fairness (group disparity) register.
Local only. Neighbours: hit_rate/precision/recall are overall
ratios, diversity is source spread, kappa is judge agreement;
this validates only whether hit rate is even across query
groups -- declared_disparity must equal max-min of per-group
hits/queries and declared_min_ratio must equal min/max rate,
both derived from counts. meets_target requires disparity <=
target, >=2 groups, each group >=20 queries; hiding a met
target rejected. Same cohort hash once only. Register carries
counts/hashes/group codes only, never query text/sealed answers.
failed/skipped need reason, metrics null, fairness_attention.
Empty no_fairness_record. flips_true_number always False,
true 0/68, contrast 0/100, price null, synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention, 2 unreadable.
"""
import argparse, hashlib, json, math, re, sys
from datetime import datetime
from pathlib import Path
ITEM="semantic_contrast100"
RUN_RE=re.compile(r"^semantic-fairness-([1-9][0-9]*)$")
HASH_RE=re.compile(r"^[0-9a-f]{64}$")
CODE_RE=re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")
STATUSES=("completed","failed","skipped")
MIN_PER_GROUP=20; TOL=0.001
FORBIDDEN={"api_key","apikey","token","secret","password","authorization","seal_key","sealed_answer","query_text","raw_query","answer_key","result_text","snippet_text","group_member_text"}
PLACEHOLDERS={"todo","tbd","pending","n/a","none","-","待定","待补"}
def fairness_hash(runs):
    return hashlib.sha256(json.dumps(runs,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode()).hexdigest()
def derive(groups):
    rates=[g["hits"]/g["queries"] for g in groups]
    lo,hi=min(rates),max(rates)
    return hi-lo, (1.0 if hi==0 else lo/hi)
def _forbidden(o,w,e):
    if isinstance(o,dict):
        for k,v in o.items():
            if k in FORBIDDEN: e.append(f"{w}.{k} forbidden field")
            _forbidden(v,f"{w}.{k}",e)
    elif isinstance(o,list):
        for i,v in enumerate(o): _forbidden(v,f"{w}[{i}]",e)
def _text(v,f,e):
    if not isinstance(v,str) or not v.strip() or v.strip().lower() in PLACEHOLDERS:
        e.append(f"{f} must be real text"); return None
    return v.strip()
def _int(v): return isinstance(v,int) and not isinstance(v,bool)
def _num(v): return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v)
def _time(v,f,e):
    if not isinstance(v,str): e.append(f"{f} must be ISO timestamp"); return None
    try: p=datetime.fromisoformat(v.replace("Z","+00:00"))
    except ValueError: e.append(f"{f} invalid ISO timestamp"); return None
    if p.tzinfo is None: e.append(f"{f} must carry timezone"); return None
    return p
def _res(verdict,errors,att):
    return {"item":ITEM,"verdict":verdict,"errors":errors,"attention_ids":att,"flips_true_number":False,"true_number":"0/68","contrast":"0/100","price":None}
def check_fairness(record):
    errors=[]; attention=[]
    if record is None: return _res("no_fairness_record",[],[])
    if not isinstance(record,dict): return _res("fairness_invalid",["record must be an object"],[])
    _forbidden(record,"record",errors)
    if record.get("item")!=ITEM: errors.append(f"item must be {ITEM}")
    if record.get("price") is not None: errors.append("price must be null")
    if record.get("synthetic") is True: errors.append("synthetic register never counts")
    if record.get("flips_true_number") is True: errors.append("flips_true_number must not be claimed")
    runs=record.get("runs")
    if not isinstance(runs,list):
        errors.append("runs must be a list"); return _res("fairness_invalid",errors,attention)
    if not runs:
        return _res("fairness_invalid",errors,attention) if errors else _res("no_fairness_record",[],[])
    seen_ids=set(); seen_cases=set(); seen_hashes=set(); last_num=0; last_time=None
    counts={s:0 for s in STATUSES}
    for i,run in enumerate(runs):
        w=f"runs[{i}]"
        if not isinstance(run,dict): errors.append(f"{w} must be an object"); continue
        rid=run.get("run_id"); m=RUN_RE.match(rid) if isinstance(rid,str) else None
        if not m: errors.append(f"{w}.run_id must be semantic-fairness-<n>")
        else:
            n=int(m.group(1))
            if rid in seen_ids: errors.append(f"{w}.run_id duplicated")
            if n<=last_num: errors.append(f"{w}.run_id not strictly increasing")
            seen_ids.add(rid); last_num=max(last_num,n)
        case=_text(run.get("case_ref"),f"{w}.case_ref",errors)
        if case:
            if case in seen_cases: errors.append(f"{w}.case_ref duplicated")
            seen_cases.add(case)
        t=_time(run.get("measured_at"),f"{w}.measured_at",errors)
        if t:
            if last_time and t<last_time: errors.append(f"{w}.measured_at goes backwards")
            last_time=t
        for flag in ("contains_credential","contains_sealed_answer"):
            if run.get(flag) is not False: errors.append(f"{w}.{flag} must be explicit false")
        status=run.get("status")
        if status not in STATUSES:
            errors.append(f"{w}.status must be one of {STATUSES}"); continue
        counts[status]+=1
        metrics=("groups","declared_disparity","declared_min_ratio","target_max_disparity","meets_target","cohort_hash")
        if status in ("failed","skipped"):
            _text(run.get("reason"),f"{w}.reason",errors)
            for f in metrics:
                if run.get(f) is not None: errors.append(f"{w}.{f} must be null when {status}")
            attention.append(rid); continue
        if run.get("reason") is not None: errors.append(f"{w}.reason must be null when completed")
        groups=run.get("groups"); derived=None; enough=False
        if not isinstance(groups,list) or len(groups)<2:
            errors.append(f"{w}.groups must list at least 2 groups")
        else:
            codes=set(); ok=True; clean=[]
            for j,g in enumerate(groups):
                gw=f"{w}.groups[{j}]"
                if not isinstance(g,dict): errors.append(f"{gw} must be an object"); ok=False; continue
                code=g.get("group_code")
                if not isinstance(code,str) or not CODE_RE.match(code):
                    errors.append(f"{gw}.group_code must be a short code"); ok=False
                elif code in codes: errors.append(f"{gw}.group_code duplicated"); ok=False
                else: codes.add(code)
                q,h=g.get("queries"),g.get("hits")
                if not _int(q) or q<=0: errors.append(f"{gw}.queries must be positive int"); ok=False
                if not _int(h) or h<0: errors.append(f"{gw}.hits must be non-negative int"); ok=False
                if _int(q) and _int(h) and h>q: errors.append(f"{gw}.hits exceeds queries"); ok=False
                if ok: clean.append({"queries":q,"hits":h})
            if ok and len(clean)==len(groups):
                derived=derive(clean); enough=all(g["queries"]>=MIN_PER_GROUP for g in clean)
        for field,idx in (("declared_disparity",0),("declared_min_ratio",1)):
            v=run.get(field)
            if not _num(v) or not 0<=v<=1: errors.append(f"{w}.{field} must be in [0, 1]")
            elif derived and abs(v-derived[idx])>TOL: errors.append(f"{w}.{field} does not match derived")
        target=run.get("target_max_disparity")
        if not _num(target) or not 0<=target<1:
            errors.append(f"{w}.target_max_disparity must be in [0, 1)"); target=None
        meets=run.get("meets_target")
        if not isinstance(meets,bool): errors.append(f"{w}.meets_target must be bool")
        elif derived and target is not None:
            met=derived[0]<=target and enough
            if meets and not met: errors.append(f"{w} claims meets_target without disparity <= target on >={MIN_PER_GROUP} queries/group")
            if not meets and met: errors.append(f"{w} hides a met target as not met")
        ch=run.get("cohort_hash")
        if not isinstance(ch,str) or not HASH_RE.match(ch): errors.append(f"{w}.cohort_hash must be 64-hex")
        else:
            if ch in seen_hashes: errors.append(f"{w} same cohort registered twice")
            seen_hashes.add(ch)
    for field,exp in {"declared_total":len(runs),"declared_completed":counts["completed"],"declared_failed":counts["failed"],"declared_skipped":counts["skipped"]}.items():
        if not _int(record.get(field)) or record.get(field)!=exp: errors.append(f"{field} must equal derived {exp}")
    if record.get("fairness_hash")!=fairness_hash(runs): errors.append("fairness_hash does not match derived hash")
    if errors: return _res("fairness_invalid",errors,attention)
    if attention: return _res("fairness_attention",[],attention)
    return _res("fairness_valid",[],[])
def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument("path",nargs="?"); a=p.parse_args(argv)
    if not a.path:
        print(json.dumps(check_fairness(None),ensure_ascii=False)); return 1
    try: record=json.loads(Path(a.path).read_text(encoding="utf-8"))
    except (OSError,ValueError) as exc:
        print(json.dumps({"verdict":"fairness_unreadable","error":str(exc),"flips_true_number":False,"true_number":"0/68","contrast":"0/100","price":None},ensure_ascii=False)); return 2
    r=check_fairness(record); print(json.dumps(r,ensure_ascii=False))
    return 0 if r["verdict"]=="fairness_valid" else 1
if __name__=="__main__": sys.exit(main())
