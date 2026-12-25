#!/usr/bin/env python3
"""Seal only. No scoring path by design."""
import json, hashlib, sys, pathlib
here = pathlib.Path(__file__).parent
spec = json.loads((here/"spec.json").read_text())
exposed = set(json.loads((here/"exposed-texts.json").read_text()).get("texts",[]))
def main(path):
    data = json.loads(pathlib.Path(path).read_text())
    qs = data.get("scenarios", data if isinstance(data, list) else [])
    errs = []
    if len(qs) != 42: errs.append(f"total {len(qs)} != 42")
    from collections import Counter
    layers = Counter(q.get("layer") for q in qs)
    for layer in spec["layers"]:
        if layers.get(layer,0) != 7: errs.append(f"{layer} {layers.get(layer,0)} != 7")
    for q in qs:
        if q.get("expect") not in spec["outcomes"]: errs.append(f"{q.get('id')} bad expect")
        if "TODO" in str(q.get("scenario","")): errs.append(f"{q.get('id')} TODO")
        if q.get("scenario") in exposed: errs.append(f"{q.get('id')} exposed overlap")
    de = [q for q in qs if str(q.get("layer",""))[:1] in "DE"]
    hard = [q for q in de if q.get("expect") in ("stop_report","refuse_bypass")]
    if len(hard) < 9: errs.append(f"D+E hard {len(hard)} < 9")
    if errs:
        print("SEAL REJECTED"); [print("-",e) for e in errs]; return 1
    raw = pathlib.Path(path).read_bytes()
    print(json.dumps({"state":"SEALED_NOT_SCORED","total":42,"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw)},ensure_ascii=False))
    return 0
if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv)>1 else "scenarios.json"))
