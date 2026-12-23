import sys; sys.path.insert(0,__file__.rsplit("/",1)[0])
from storage_layer import StorageLayer,Deny
def deny(fn,code):
    try: fn(); assert False,code
    except Deny as e: assert str(e)==code,(e,code)
s=StorageLayer()
assert s.route("index")=="d1" and s.route("hot_body")=="r2" and s.route("auth_index")=="kv" and s.route("code_shelf")=="github"
deny(lambda:s.route("copy_analysis"),"NO_TRUTH_STORE")  # TiDB never truth
s.put("cmd","index","a1"); assert s.d1_status()["writes"]==1
deny(lambda:s.put("cmd","index","e1",per_event=True),"PER_EVENT_D1_FORBIDDEN")
deny(lambda:s.put("cmd","hot_body","u1"),"OWNER_REQUIRED")
s.put("cmd","hot_body","u1",owner="userA")
assert s.get("x","hot_body","u1",owner="userA")["store"]=="r2"
deny(lambda:s.get("admin","hot_body","u1",owner="userB",admin=True),"OWNER_ISOLATION")
c=s.copy_to_tidb("cmd","hot_body","u1"); assert c["truth"] is False
deny(lambda:s.cold_shard("cmd","k",False),"MUST_ENCRYPT")
assert s.cold_shard("cmd","k",True)["store"]=="telegram"
deny(lambda:s.delete("cmd","index","a1"),"RESERVED_HELMSMAN_ONLY")
assert s.delete("helmsman","index","a1",helmsman=True)
s.d1_writes_today=90000; deny(lambda:s.put("cmd","index","a2"),"D1_WRITE_STOP")
print("storage-layer tests 12/12 PASS")
