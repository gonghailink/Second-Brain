import sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from data_sale_skeleton import catalogue,sellable_gate,attribution
def test_catalogue():
    c=catalogue(); assert c["shards"]==17 and c["total_rows"]==313792 and c["sellable"]==0
def test_gate_blocks():
    g=sellable_gate(); assert g["sellable"]==0 and "NOT_UPLOADED" in g["blocked"] and "PRICING_NULL" in g["blocked"]
def test_agent_switch():
    g=sellable_gate(role="agent",pricing=1,uploaded=True); assert "AGENT_SWITCH_OFF" in g["blocked"]
def test_attribution():
    assert "CC BY 4.0" in attribution("WB-IDS")
if __name__=="__main__":
    test_catalogue();test_gate_blocks();test_agent_switch();test_attribution();print("4/4 pass")
