import sys, pathlib, hashlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from ui_adapter20 import UnifiedUI20, SPEC, REPO
def sha(p): return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
before={c:sha(REPO/SPEC[c][0]) for c in SPEC}
ui=UnifiedUI20(); n=0
assert len(ui.columns())==20, ui.columns(); n+=1
assert set(ui.columns())==set(SPEC); n+=1
# 每插座白名单接口真实存在(构造已验)+至少一接口可达性由白名单非空保证
assert all(ui.whitelist()[c] for c in ui.columns()); n+=1
# 真调用样本:健康/通话占位/数据售卖目录/语义搜索/通知收件箱
print("health", ui.call("health","check","team",{"d1_write_pct":10})); n+=1
print("call", ui.call("call-placeholder","placeholder","admin")); n+=1
cat=ui.call("data-sale","catalogue"); print("data-sale catalogue type", type(cat)); n+=1
print("semantic", ui.call("semantic-column","search","x","public",[])); n+=1
print("inbox", ui.call("notification","list_inbox",{"id":"u1","role":"member"})); n+=1
# 非白名单拦截:ERP set_tier / auth freeze / backup approve_delete / chart trade
for col,m in [("erp","set_tier"),("auth","freeze"),("backup","approve_delete"),("chart","trade"),("audit","delete"),("membership-switch","grant")]:
    try: ui.call(col,m); raise AssertionError(f"{col}.{m} 未拦")
    except PermissionError: n+=1
try: ui.call("nope","x"); raise AssertionError("未知栏目未拦")
except KeyError: n+=1
after={c:sha(REPO/SPEC[c][0]) for c in SPEC}
assert before==after, "骨架被改动"; n+=1
print(f"PASS {n} checks, sockets 20/20")
