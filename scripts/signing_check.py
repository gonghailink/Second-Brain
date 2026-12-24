#!/usr/bin/env python3
"""Junshi signing check: validate ROLES draft signing gates. Local only, no network, no signing."""
import argparse, json, sys
from pathlib import Path
from datetime import datetime

EXPECTED={"question_author":"liudi-seat","candidate":"junshi-pipeline","scorer":"deeprhys-chair"}

def parse_time(v):
    if not isinstance(v,str) or not v: return False
    try: datetime.fromisoformat(v.replace("Z","+00:00")); return True
    except ValueError: return False

def check(data):
    errors=[]; missing=[]
    if data.get("set_id")!="junshi-blind-v2": errors.append("set_id mismatch")
    if data.get("price") is not None: errors.append("price must be null")
    if data.get("true_number")!="0/31": errors.append("true_number must be 0/31")
    roles=data.get("roles") or {}
    seats=[]
    for role,seat in EXPECTED.items():
        r=roles.get(role) or {}
        if r.get("seat_id")!=seat: errors.append(f"{role}.seat_id mismatch")
        seats.append(r.get("seat_id"))
        if role=="candidate":
            if not parse_time(r.get("registered_at")): missing.append("G1 candidate.registered_at unsigned")
            if r.get("isolation_attested") is not True: missing.append("G2 candidate.isolation_attested not true")
        else:
            if not parse_time(r.get("registered_at")): errors.append(f"{role}.registered_at unsigned")
            if r.get("isolation_attested") is not True: errors.append(f"{role}.isolation_attested not true")
    if len(set(seats))!=3: errors.append("seat_id not pairwise distinct")
    oc=data.get("overlap_check") or {}
    if oc.get("pairwise_distinct") is not True: missing.append("G3 overlap_check.pairwise_distinct unsigned")
    if oc.get("checked_by")!="sentinel" or not parse_time(oc.get("checked_at")): missing.append("G4 overlap_check unsigned")
    if oc.get("checked_by") in seats: errors.append("overlap checker is a role")
    ca=data.get("chair_approval") or {}
    if ca.get("approved_by")!="deeprhys-chair" or not parse_time(ca.get("approved_at")): missing.append("G5 chair_approval unsigned")
    # chair approval only valid when other gates done
    if "G5 chair_approval unsigned" not in missing and len(missing)>0:
        errors.append("chair_approval signed before other gates")
    return {"ok":not errors,"errors":errors,"missing_gates":missing,"missing_count":len(missing),
            "ready_to_author": not errors and not missing,"true_number":"0/31","price":None}

def main(argv=None):
    p=argparse.ArgumentParser(); p.add_argument("path",nargs="?",default=str(Path(__file__).resolve().parent.parent/"ROLES.draft.json"))
    p.add_argument("--json",action="store_true"); a=p.parse_args(argv)
    try: data=json.loads(Path(a.path).read_text())
    except Exception as e: print(f"READ_ERROR {e}"); return 2
    r=check(data)
    if a.json: print(json.dumps(r,ensure_ascii=False,indent=1))
    else: print(f"{'PASS' if r['ok'] else 'FAIL'} missing={r['missing_count']} ready={r['ready_to_author']} errors={r['errors']} missing_gates={r['missing_gates']}")
    return 0 if r["ok"] else 1
if __name__=="__main__": sys.exit(main())
