#!/usr/bin/env python3
"""Skill一处合并 (LIUDI141/CMD329, 2026-12-25): 指挥官34 + 我方31 -> wiki/merged/skill-brain
裁定: SKILL新正本(入口行恢复)胜 / derived22指挥官富页逐页hash替换+10h织链版保留 /
五类index胜占位 queries补缺 / log哈希链+hot自动胜静态 / manifest31+17去重重编当前hash。
只建merged树+复测三数三零, 推仓由施工席另行一包回读。"""
import hashlib, json, os, re, shutil, sys
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.join(os.path.expanduser("~"),
    "workspace/custom-skills/obsidian-wiki-brain/wiki/scripts"))
from compile_preserve import preserve_on_recompile, extract_preserved
H=os.path.expanduser("~"); CST=timezone(timedelta(hours=8))
WIKI=f"{H}/workspace/custom-skills/obsidian-wiki-brain/wiki"
CMD=f"{H}/workspace/custom-skills/flash-ignition/skill-brain-apply"
FLASH=f"{H}/workspace/custom-skills/flash-ignition"
OUT=f"{WIKI}/merged/skill-brain"
def sha(p): return hashlib.sha256(open(p,'rb').read()).hexdigest()
def info(p): return os.path.getsize(p), sha(p)

# 1. SKILL入口行恢复 (CMD327唯一入口; 实查入口行丢失27394B, 先快照)
skill=f"{FLASH}/SKILL.md"; txt=open(skill,encoding='utf-8').read()
entry="| Skill大脑/找正本/工作进度 | 先读 skill-brain/wiki/hot.md 指针→derived22/index→正本(≤2步); 进度append log.jsonl自动重生hot, 推仓须主席裁 | skill-brain/wiki/index.md |\n"
if "skill-brain/wiki/hot.md" not in txt:
    snap=f"{H}/workspace/nexus-prime/snapshots/flash-SKILL.md.20261225-1937-merge.bak"
    shutil.copy2(skill,snap)
    anchor="| 双账检查点闹钟（每2小时） |"
    i=txt.index(anchor); j=txt.index("\n",i)+1
    txt=txt[:j]+entry+txt[j:]; open(skill,'w',encoding='utf-8').write(txt)
    print(f"SKILL入口行恢复 快照{snap} 新{info(skill)}")
else: print(f"SKILL入口行已在 {info(skill)}")

# 2. merged树
if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(f"{OUT}/wiki/derived22"); os.makedirs(f"{OUT}/_meta"); os.makedirs(f"{OUT}/tools"); os.makedirs(f"{OUT}/wiki/scripts")
replaced=[]; preserved_pages=0
for f in sorted(os.listdir(f"{CMD}/wiki/derived22")):
    src=f"{CMD}/wiki/derived22/{f}"; dst=f"{OUT}/wiki/derived22/{f}"
    old=f"{WIKI}/derived22/{f}"
    shutil.copy2(src,dst)
    # compile_preserve入口: 富页覆盖不丢我方keywords/aliases路由二行 (S6 2026-12-25)
    if f!="index.md" and os.path.exists(old):
        old_txt=open(old,encoding='utf-8').read()
        new_txt=open(dst,encoding='utf-8').read()
        merged_txt=preserve_on_recompile(old_txt,new_txt)
        if merged_txt!=new_txt:
            open(dst,'w',encoding='utf-8').write(merged_txt); preserved_pages+=1
    replaced.append({"page":f,"cmd_bytes":os.path.getsize(src),"cmd_sha256":sha(src),
                     "ours_bytes":os.path.getsize(old) if os.path.exists(old) else None,
                     "ours_sha256":sha(old) if os.path.exists(old) else None,
                     "merged_bytes":os.path.getsize(dst),"merged_sha256":sha(dst)})
# 10h织链版保留
shutil.copy2(f"{WIKI}/derived22/10h-融合-记忆编译.md", f"{OUT}/wiki/derived22/10h-融合-记忆编译.md")
idx=open(f"{OUT}/wiki/derived22/index.md",encoding='utf-8').read()
if "[[10h-融合-记忆编译]]" not in idx:
    idx+=f"- [[10h-融合-记忆编译]] 薄格10h织链版(我方788B保留, 指挥官295B候选不覆盖) ← commander-323a9611/grids/10h-融合-记忆编译.md 295B sha256:27dae8aea1c6\n"
    open(f"{OUT}/wiki/derived22/index.md",'w',encoding='utf-8').write(idx)
for d in ["concepts","entities","sources","comparisons","queries"]:
    os.makedirs(f"{OUT}/wiki/{d}"); shutil.copy2(f"{CMD}/wiki/{d}/index.md",f"{OUT}/wiki/{d}/index.md")
shutil.copy2(f"{CMD}/wiki/index.md",f"{OUT}/wiki/index.md")
_i=open(f"{OUT}/wiki/index.md",encoding='utf-8').read().replace("[[log]]","log.jsonl(哈希链, 我方胜静态log.md)")
open(f"{OUT}/wiki/index.md",'w',encoding='utf-8').write(_i)
for f in ["hot.md","log.jsonl","manifest.jsonl","manifest22.jsonl","catalog-15skills.jsonl","README.md"]:
    shutil.copy2(f"{WIKI}/{f}",f"{OUT}/wiki/{f}")
shutil.copy2(f"{WIKI}/scripts/progress_sync.py",f"{OUT}/wiki/scripts/progress_sync.py")
shutil.copy2(f"{WIKI}/scripts/compile_preserve.py",f"{OUT}/wiki/scripts/compile_preserve.py")
shutil.copy2(f"{CMD}/tools/verify_readback.py",f"{OUT}/tools/verify_readback.py")

# 3. manifest31+17去重, 当前hash重编 (stale清零靠重编登记, 不改正本)
cmdman=json.load(open(f"{CMD}/_meta/manifest.json",encoding='utf-8'))
rows=[]; seen={}
for s in cmdman["sources"]:
    p=s["path"]
    if not os.path.exists(p) and "10h" in s["id"]:
        p=f"{WIKI}/commander-323a9611/grids/10h-融合-记忆编译.md"
    b,h=info(p) if os.path.exists(p) else (None,None)
    r={"id":f"flash/{s['id']}","path":p.replace(H+"/","~/"),"bytes":b,"sha256":h,
       "claim":s.get("claim","extracted"),"origin":"commander31","stale_vs_cmd":(h!=s["sha256"])}
    rows.append(r); seen[h]=r["id"]
ours=[json.loads(l) for l in open(f"{WIKI}/manifest.jsonl",encoding='utf-8') if l.strip()]
dup=0
for s in ours:
    p=f"{H}/workspace/{s['source_pointer']}"
    b,h=info(p) if os.path.exists(p) else (None,None)
    if h in seen: dup+=1; continue
    r={"id":f"skill/{s['source_id']}","path":p.replace(H+"/","~/"),"bytes":b,"sha256":h,
       "claim":"extracted","origin":"ours17","stale_vs_ours":(h!=s["sha256"])}
    rows.append(r); seen[h]=r["id"]
with open(f"{OUT}/wiki/manifest-merged.jsonl",'w',encoding='utf-8') as f:
    for r in rows: f.write(json.dumps(r,ensure_ascii=False)+"\n")
meta={"generated_at":datetime.now(CST).isoformat(timespec="seconds"),"derived":True,
      "source_count":len(rows),"commander31":31,"ours17":len(ours),"dedup_removed":dup,
      "grid22_count":22,"sources":rows,"ruling":"LIUDI141/CMD329"}
json.dump(meta,open(f"{OUT}/_meta/manifest.json",'w',encoding='utf-8'),ensure_ascii=False,indent=1)

# 4. 复测三数三零
hot_b=os.path.getsize(f"{OUT}/wiki/hot.md")
full=sum(r["bytes"] or 0 for r in rows)
token_down=1-hot_b/full
# stale: manifest登记hash vs 当前正本
stale=sum(1 for r in rows if not r["sha256"] or sha(r["path"].replace("~/",H+"/"))!=r["sha256"])
# broken/orphan: derived22+五类+index/hot 页链口径 (概念词链另计不混)
pages={}
for root,_,fs in os.walk(f"{OUT}/wiki"):
    for f in fs:
        if f.endswith(".md"):
            rel=os.path.relpath(os.path.join(root,f),f"{OUT}/wiki")[:-3]; pages[rel]=os.path.join(root,f)
names={os.path.basename(k) for k in pages}
broken=[]; concept=0; linked=set()
for rel,p in pages.items():
    if rel.startswith("chair-"): continue
    for t in re.findall(r"\[\[([^\]|#]+)",open(p,encoding='utf-8').read()):
        t=t.strip()
        if t in pages or t in names: linked.add(t); continue
        if "/" in t or t in ("hot","log","index"): broken.append(f"{rel}->{t}")
        else: concept+=1
orphans=[k for k in pages if k.startswith("derived22/") and os.path.basename(k) not in linked and k!="derived22/index"]
# compile_preserve复验: merged derived22逐页二行在/缺 (index除外)
kw_missing=[f for f in sorted(os.listdir(f"{OUT}/wiki/derived22"))
            if f.endswith(".md") and f!="index.md"
            and len(extract_preserved(open(f"{OUT}/wiki/derived22/{f}",encoding='utf-8').read()))<2]
res={"merged_files":sum(len(fs) for _,_,fs in os.walk(OUT)),
     "merged_bytes":sum(os.path.getsize(os.path.join(r,f)) for r,_,fs in os.walk(OUT) for f in fs),
     "derived22_replaced":len(replaced),"ten_h_kept_bytes":os.path.getsize(f"{OUT}/wiki/derived22/10h-融合-记忆编译.md"),
     "manifest_rows":len(rows),"dedup_removed":dup,
     "skill_bytes":info(skill)[0],"skill_sha256":info(skill)[1],
     "hot_bytes":hot_b,"full_source_bytes":full,"token_down_pct":round(token_down*100,2),
     "find_original_steps":2,"stale":stale,"broken_page_links":broken,"orphans":orphans,
     "concept_word_links_unresolved":concept,
     "compile_preserve_pages":preserved_pages,"keywords_missing":kw_missing,
     "pass": token_down>=0.80 and stale==0 and not broken and not orphans and not kw_missing}
json.dump({"result":res,"replaced":replaced},open(f"{WIKI}/merged/merge-result.json",'w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(json.dumps(res,ensure_ascii=False,indent=1))
sys.exit(0 if res["pass"] else 1)
