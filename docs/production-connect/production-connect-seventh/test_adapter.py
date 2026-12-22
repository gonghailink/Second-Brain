import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from brain_article_production_adapter import embedding_state, navigation_tree
from brain_article import BrainArticleSkeleton
# 1 real embedding log parses, verdict present, shuban numbers are ints
emb = embedding_state(); assert emb["verdict"] and isinstance(emb["shuban_gap"], int)
# 2 real navigation manifest = 20 dirs
tree, n, files, b = navigation_tree(); assert n == 20 and len(tree) == 20 and files > 0
# 3 degraded gate blocks verified+tagged write in-memory
sk = BrainArticleSkeleton(embedding_ok=False, d1_write_used=1)
assert sk.write("team","a","t","x",verified=True,tags=["t"])["error"] == "EMBEDDING_DEGRADED_WRITE_BLOCKED"
# 4 public navigate denied; team ok
assert sk.navigate("public")["error"] == "PERMISSION_DENIED"
assert sk.navigate("team", tree=tree)["ok"] is True
# 5 machine article to shelf only
assert sk.write("team","m","t","x",kind="machine",verified=True,tags=["t"])["error"] == "MACHINE_ARTICLE_TO_SHELF_POINTER_ONLY"
print("PASS 5/5")
