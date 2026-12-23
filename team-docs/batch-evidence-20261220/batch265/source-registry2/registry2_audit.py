"""源注册表二审计: sem拆分/wave状态/炼金入册/SLA全册。冲突宪法:八维仲裁在引擎之上。"""
import json, pathlib
HERE = pathlib.Path(__file__).parent
def load():
    return json.loads((HERE / "source-registry-v2.json").read_text())
def audit(reg=None):
    reg = reg or load()
    ids = [s["id"] for s in reg["sources"]]
    assert len(ids) == len(set(ids)), "ID重复"
    idset = set(ids)
    five = ["sem-cn-tax", "sem-us-labor", "sem-cn-court", "sem-us-housing", "sem-cn-health"]
    for i in five:
        assert i in idset, i
    parent = next(s for s in reg["sources"] if s["id"] == "semantic-legal")
    assert parent["split_into"] == five and parent["mount_policy"].startswith("deprecated")
    for s in reg["sources"]:
        sla = s["freshness_sla"]
        assert isinstance(sla["sla_days"], int) and sla["sla_days"] > 0, s["id"]
        assert s["freshness"]["sla_days"] == sla["sla_days"]
        assert sla["warn_at_days"] < sla["sla_days"] or sla["sla_days"] <= 2
    for ind in reg["alchemy_indicators"]:
        for c in ind["components"]:
            assert c in idset, (ind["id"], c)
        assert "禁" in ind["calibre"] or "分标" in ind["calibre"] or "不" in ind["calibre"] or "明标" in ind["calibre"]
    for e in reg["edges"]:
        assert e["from"] in idset and e["to"] in idset, e
    return {"sources": len(ids), "edges": len(reg["edges"]),
            "alchemy": len(reg["alchemy_indicators"]), "sem_split": five}
def freshness_status(source, age_days):
    """age<=warn fresh; <=sla aging; >sla stale(降置信不藏); age None=灰待补不填零。"""
    if age_days is None:
        return "grey_missing"
    sla = source["freshness_sla"]
    if age_days <= sla["warn_at_days"]:
        return "fresh"
    if age_days <= sla["sla_days"]:
        return "aging"
    return "stale"
if __name__ == "__main__":
    print(audit())
