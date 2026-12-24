import json,hashlib,pathlib,sys
base=pathlib.Path(__file__).parent
data=json.loads((base/"arxiv-electron-entries.json").read_text(encoding="utf-8"))
card=json.loads((base/"catalogue-card.json").read_text(encoding="utf-8"))["cards"][0]
raw=(base/"arxiv-electron-entries.json").read_bytes()
sha=hashlib.sha256(raw).hexdigest()
ids=[e["arxiv_id"] for e in data["entries"]]
checks={
 "entry_count_10": data["entry_count"]==10==len(ids),
 "ids_unique": len(set(ids))==len(ids),
 "titles_nonempty": all(e["title"].strip() for e in data["entries"]),
 "dates_present": all(e["updated"] and e["published"] for e in data["entries"]),
 "sha_matches_card": sha==card["evidence"]["sha256"],
 "bytes_matches_card": len(raw)==card["evidence"]["bytes"],
 "not_deployed": data["deployed"] is False and data["flips_true_number"] is False,
}
print(json.dumps({"checks":checks,"bytes":len(raw),"sha256":sha,"entry_count":len(ids),"first_id":ids[0],"last_id":ids[-1]},ensure_ascii=False,indent=2))
sys.exit(0 if all(checks.values()) else 1)
