#!/usr/bin/env python3
"""仓->R2冷备份自动同步：最新包经gw nexuscloud-drive上传+回读sha256校验，失败exit1报警。"""
import base64, hashlib, json, os, sys, urllib.request, pathlib
GW=os.environ.get("GW_URL","https://gw.333200.xyz/mcp")
KEY=os.environ.get("GW_API_KEY","")
if not KEY:
    print("ALARM: GW_API_KEY secret missing, R2 sync not run"); sys.exit(1)
pack=sorted(pathlib.Path("backups").glob("brain-*.json.gpg"))[-1]
data=pack.read_bytes(); sha=hashlib.sha256(data).hexdigest()
def call(tool,args):
    body=json.dumps({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":tool,"arguments":args}}).encode()
    req=urllib.request.Request(GW,data=body,headers={"Authorization":f"Bearer {KEY}","Content-Type":"application/json","User-Agent":"brain-backup-r2-sync/1.0","Accept":"application/json, text/event-stream"})
    with urllib.request.urlopen(req,timeout=300) as r:
        return r.read().decode()
up=call("nexuscloud-drive__upload",{"path":f"NexusPrime/brain-cold/{pack.name}","content":base64.b64encode(data).decode(),"encoding":"base64"})
print("upload:",up[:300])
down=call("nexuscloud-drive__download",{"path":f"NexusPrime/brain-cold/{pack.name}"})
# download returns base64 payload in text content; extract longest b64 token
import re
cands=re.findall(r"[A-Za-z0-9+/=]{1000,}",down)
ok=False
for c in cands:
    try:
        if hashlib.sha256(base64.b64decode(c)).hexdigest()==sha: ok=True
    except Exception: pass
print(f"pack={pack.name} bytes={len(data)} sha256={sha} readback_match={ok}")
sys.exit(0 if ok else 1)
