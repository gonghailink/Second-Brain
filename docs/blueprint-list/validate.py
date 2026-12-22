import json,pathlib,collections
p=pathlib.Path(__file__).parent/"blueprint-list.json"
d=json.loads(p.read_text()); items=d["items"]
assert len({i["id"] for i in items})==len(items),"dup id"
for i in items:
    for k in ("id","title","layer","owner","state","blocker","next_step","acceptance","mother_step"):
        assert i.get(k),f"{i['id']} missing {k}"
    assert i["state"] in ("半枝","整枝")
print("items",len(items),"states",dict(collections.Counter(i["state"] for i in items)),"owners",dict(collections.Counter(i["owner"] for i in items)),"layers",dict(collections.Counter(i["layer"] for i in items)))
print("ALL OK")
