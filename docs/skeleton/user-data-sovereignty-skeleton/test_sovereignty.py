import sys; sys.path.insert(0,".")
from sovereignty import Sovereignty,Denied,MIN_GROUP
s=Sovereignty(); ok=0
def expect(fn,should_pass,name):
    global ok
    try: fn(); r=True
    except Denied: r=False
    assert r==should_pass,name; ok+=1
expect(lambda:s.put("u1","u1","sales",{"n":1}),True,"owner put")
expect(lambda:s.put("platform","u1","sales",{"n":2}),False,"platform no write")
expect(lambda:s.read_raw("u1","u1","sales"),True,"owner read")
expect(lambda:s.read_raw("admin","u1","sales"),False,"admin no raw")
expect(lambda:s.read_raw("platform","u1","sales"),False,"platform no raw")
expect(lambda:s.export("u1","u1","user_github_private"),True,"export own repo")
expect(lambda:s.export("u1","u1","platform_bucket"),False,"export not platform")
expect(lambda:s.aggregate("sales"),False,"no consent no aggregate")
for i in range(MIN_GROUP):
    u=f"u{i}"; s.put(u,u,"sales",{"n":1}); s.set_consent(u,u,"sales",True)
agg=s.aggregate("sales"); assert agg["contributors"]==MIN_GROUP and not agg["raw_exposed"]; ok+=1
s.set_consent("u0","u0","sales",False)
expect(lambda:s.aggregate("sales"),False,"revoke drops below min")
expect(lambda:s.delete("admin","u1","sales"),False,"admin no delete")
expect(lambda:s.delete("u1","u1","sales"),True,"owner delete")
print(f"{ok}/{ok} pass audit={len(s.audit_log())}")
