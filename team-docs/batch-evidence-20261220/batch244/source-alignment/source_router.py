"""问题->选源路由:新鲜度闸+口径冲突闸+双路核验触发。注册表单一真相。"""
import json, os
REG=json.load(open(os.path.join(os.path.dirname(__file__),"source-registry.json")))
BY={s["id"]:s for s in REG["sources"]}
ROUTES=[  # (关键词, 源集, 呈现)
 (("债务","欠","外债"),["wb-ids","imf-weo","bis-tc"],"三源齐呈,分口径禁混算"),
 (("贸易","出口","进口"),["un-comtrade","customs-cn"],"镜像对照,差额留核验线索"),
 (("苏伊士","船舶","港口","流量","咽喉"),["imf-portwatch","scfi"],"物理量为主,运价互补"),
 (("粮食","库存","小麦","玉米"),["usda","fao"],"双源对照禁混算"),
 (("制裁","名单"),["ofac","eu-sanctions"],"名单分源标注"),
]
def route(question):
    for kw,src,present in ROUTES:
        if any(k in question for k in kw):
            picked=[BY[s] for s in src if s in BY]
            edges=[e for e in REG["edges"] if e["from"] in src or e["to"] in src]
            return {"question":question,"sources":[s["id"] for s in picked],"present":present,
              "freshness_gate":[f"{s['id']}:{s['frequency']}|货架={s['shelf']}" for s in picked],
              "calibre_gate":"禁混算" if any("禁混算" in e["type"] for e in edges) else "分源标注",
              "dual_verify":any("镜像" in e["type"] for e in edges),
              "semantic":"意义引擎索引元数据+原文;结构化数走阿拉丁货架",
              "missing":[s for s in src if s not in BY]}
    return {"question":question,"sources":[],"present":"无路由:先查注册表64源/地图,不得编源","dual_verify":False}
if __name__=="__main__":
    for q in ["巴基斯坦债务多少","中美贸易差多少","苏伊士流量怎样","美国政府债务多少","全球粮食库存怎样"]:
        print(json.dumps(route(q),ensure_ascii=False))
