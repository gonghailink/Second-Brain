import sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from collection_production_adapter import run,door_of
r=run(); n=0
def ok(c):
    global n; assert c; n+=1
ok(r["sources"]==89 and r["edges"]==30 and r["alchemy"]==7)
ok(r["registered_in_skeleton"]==89 and r["register_fail"]==0)
ok(r["checked_in_skeleton"]==89 and r["catalogue_public"]==89)
ok(r["ignition_without_order"]["why"]=="no_ignition_without_order")
ok(door_of({"entry":"https://x/rss"})=="rss")
print(f"{n}/{n} PASS")
