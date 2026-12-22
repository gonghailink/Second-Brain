import sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from semantic_skeleton import search
DOCS=[{"title":"语义搜索骨架","body":"semantic skeleton","url":"https://example.org/a","door":"rss","original_lang":"zh","freshness":"2026-12-22","scope":"public"},
{"title":"语义内部","body":"语义","url":"https://example.org/b","door":"mcp","original_lang":"zh","freshness":"2026-12-22","scope":"team"},
{"title":"语义野门","body":"语义","url":"https://example.org/c","door":"scrape_wall","original_lang":"zh","freshness":"2026-12-22","scope":"public"}]
def test_team_rank_and_door_gate():
    r=search("语义","team",DOCS); assert len(r["results"])==2 and r["door_trace"][0]["rejected"]=="DOOR_NOT_REGISTERED"
def test_public_switch_off():
    assert search("语义","public",DOCS)["error"]=="PERMISSION_DENIED"
def test_empty_query():
    assert search(" ","team",DOCS)["error"]=="EMPTY_QUERY"
def test_degraded_flagged_zero_hops():
    r=search("语义","team",DOCS); assert r["degraded_flag"] and r["model_hops"]==0
