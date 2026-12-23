import sys,pathlib; sys.path.insert(0,str(pathlib.Path(__file__).parent))
from mother_wire import MotherWire,WireError
def ok(f):
    try: f(); return True
    except Exception as e: print("FAIL",e); return False
def raises(f):
    try: f(); return False
    except WireError: return True
w=MotherWire(); n=0
def check(name,cond):
    global n; n+=1; print(("PASS" if cond else "FAIL"),name); assert cond
check("register", w.register("cockpit_pref",lambda a,p,u:{"echo":a,"user":u})=="cockpit_pref")
check("duplicate rejected", raises(lambda:w.register("cockpit_pref",lambda a,p,u:1)))
check("unknown organ rejected", raises(lambda:w.register("nope",lambda a,p,u:1)))
check("basic switch on call", w.call("cockpit_pref","get",actor="u1")=={"echo":"get","user":"u1"})
w.register("matrix_social",lambda a,p,u:"joined")
check("matrix default off blocked", raises(lambda:w.call("matrix_social","join",actor="u1")))
check("admin superset same path", w.call("matrix_social","join",actor="boss",role="admin")=="joined")
check("user cannot flip platform switch", raises(lambda:w.set_switch("matrix_social",True,"user")))
w.set_switch("matrix_social",True,"platform")
check("after platform on, user call", w.call("matrix_social","join",actor="u1")=="joined")
check("secret value rejected", raises(lambda:w.call("cockpit_pref","set",{"api_key":"sk-x"},actor="u1")))
check("unwired organ rejected", raises(lambda:w.call("kb_node","x",actor="u1")))
h=w.health(); check("health missing listed", "kb_node" in h["missing"] and h["audit_len"]>=4)
check("fingerprint stable len16", len(w.fingerprint("ref1"))==16 and w.fingerprint("ref1")==w.fingerprint("ref1"))
print(f"{n}/{n} passed")
