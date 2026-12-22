from brain_article import BrainArticleSkeleton
def main():
    b=BrainArticleSkeleton(embedding_ok=False)
    assert b.navigate("public")["error"]=="PERMISSION_DENIED"
    assert b.write("team","a1","t","body",verified=True,tags=["x"])["error"]=="EMBEDDING_DEGRADED_WRITE_BLOCKED"
    b2=BrainArticleSkeleton(embedding_ok=True)
    assert b2.write("team","a1","t","body",verified=False,tags=["x"])["error"]=="UNVERIFIED_NOT_IN_BRAIN"
    assert b2.write("team","a1","t","body",verified=True,tags=[])["error"]=="TAG_GATE"
    assert b2.write("team","m1","t","body",kind="machine",verified=True,tags=["x"])["error"]=="MACHINE_ARTICLE_TO_SHELF_POINTER_ONLY"
    r=b2.write("admin","a1","正本","正文",verified=True,tags=["八维"],align_main="a1"); assert r["ok"] and r["readback_chars"]==2
    r=b2.write("team","a1","正本","正文改",verified=True,tags=["八维"]); assert r["edit_in_place"]
    assert b2.read("member","a1")["article"]["body"]=="正文改"
    assert b2.retire("team","a1")["error"]=="MERGE_TARGET_REQUIRED"
    assert b2.retire("team","a1",merged_into="a2")["ok"]
    b3=BrainArticleSkeleton(embedding_ok=True,d1_write_used=100000)
    assert b3.write("team","a9","t","b",verified=True,tags=["x"])["error"]=="D1_WRITE_BUDGET"
    assert len(b2.audit_log())>=8
    print("10/10 pass")
if __name__=="__main__": main()
