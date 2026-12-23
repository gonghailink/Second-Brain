"""batch245 意义引擎对齐: 语义8/9挂registry ID + 真卡ingest样机 + 冲突表22条机器边 + 冲突宪法审计闸。
long-en待掌舵人裁, 不擅自定/不入卡。未部署。"""
import hashlib, html, json, re, urllib.request
from pathlib import Path
BASE=Path(__file__).resolve().parents[2]
REG=json.loads((BASE/"batch244/source-alignment/source-registry.json").read_text())
REG_IDS={s["id"] for s in REG["sources"]}

# 语义9类 -> registry ID (batch44/46/47/49实核; 直挂3/聚合挂5/待裁1)
SEMANTIC_SOURCES=[
 {"class":"cn-tax","status":"verified","registry_id":"semantic-legal","proposed_id":"sem-cn-tax","mount":"聚合挂(待注册表拆分)","url":"https://www.chinatax.gov.cn/chinatax/n810219/n810744/n3752930/n3752974/c3970366/content.html","country":"CN","lang":"zh","kind":"statute","basis":"batch44"},
 {"class":"us-labor","status":"verified","registry_id":"semantic-legal","proposed_id":"sem-us-labor","mount":"聚合挂(待拆分;DOL!=BLS不挂bls-bea)","url":"https://www.dol.gov/general/topic/wages/minimumwage","country":"US","lang":"en","kind":"guidance","basis":"batch44"},
 {"class":"cn-court","status":"verified","registry_id":"semantic-legal","proposed_id":"sem-cn-court","mount":"聚合挂(待拆分)","url":"http://gongbao.court.gov.cn/Details/9cb05785bb151f791c1634ed0d1b0b.html","country":"CN","lang":"zh","kind":"statute","basis":"batch46"},
 {"class":"us-housing","status":"verified","registry_id":"semantic-legal","proposed_id":"sem-us-housing","mount":"聚合挂(待拆分)","url":"https://www.hud.gov/page/538","country":"US","lang":"en","kind":"guidance","basis":"batch46"},
 {"class":"cn-health","status":"verified","registry_id":"semantic-legal","proposed_id":"sem-cn-health","mount":"聚合挂(待拆分)","url":"https://www.nhsa.gov.cn/attach/0/bab0c20ab5604f69ab84ae22ab520274.pdf","country":"CN","lang":"zh","kind":"regulation","basis":"batch47"},
 {"class":"us-sec","status":"verified","registry_id":"sec-edgar","proposed_id":None,"mount":"直挂","url":"https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/0000320193-25-000079-index.htm","country":"US","lang":"en","kind":"filing_index","basis":"batch47"},
 {"class":"eu-trade","status":"verified","registry_id":"eu-sanctions","proposed_id":"sem-eu-trade","mount":"直挂同机构(EUR-Lex原文语义/名单阿拉丁)","url":"https://eur-lex.europa.eu/eli/reg/2013/952/oj","country":"EU","lang":"en","kind":"regulation","basis":"batch47"},
 {"class":"long-cn","status":"verified","registry_id":"gov-policy-cn","proposed_id":"sem-long-cn","mount":"直挂同机构(事件阿拉丁/原文语义;公报切段)","url":"http://www.npc.gov.cn/wxzlhgb/c27214/gb2024/202402/P020240202330064224451.pdf","country":"CN","lang":"zh","kind":"statute","basis":"batch49"},
 {"class":"long-en","status":"pending_ruling","registry_id":"semantic-legal","proposed_id":"sem-long-en","mount":"待掌舵人裁(语义等价vs原词),裁前不入卡","url":"https://www.acquisition.gov/node/31867/printable/pdf","country":"US","lang":"en","kind":"contract_terms","basis":"batch49"},
]

# 冲突表22条 (batch241) -> 机器边: from/to须在registry, 外部节点标external
CONFLICT_EDGES=[
 (1,"wb-wdi","wb-ids","同机构分工","宏观指标vs债务矩阵,债务只走IDS"),
 (2,"wb-ids","imf-weo","禁混算","债务三口径;另bis-tc同组"),
 (3,"imf-weo","imf-gdd","同机构分工","WEO主采,GDD只补部门拆分"),
 (4,"un-comtrade","customs-cn","镜像对照","同流向两数分标不合并"),
 (5,"wto","un-comtrade","分工","WTO关税规则,流量只走Comtrade"),
 (6,"oecd","eurostat-trade","禁双采","OECD深账vs Eurostat高频"),
 (7,"ecb","frankfurter","退役序","ECB直采后Frankfurter退役;ecb/eurostat分工"),
 (8,"fred","bls-bea","主采+对照","FRED主采,原始只作修订对照"),
 (9,"fao","usda","镜像禁混算","USDA快FAO慢同商品分标"),
 (10,"eia","opec","三方对照","EIA主采/OPEC语义抽数/IEA备查(iea同组)"),
 (11,"imf-portwatch","scfi","三面分标","流量/运价/IMO登记不替代(imo同组)"),
 (12,"caac","adsb","双路对照","IATA备查(iata同组)"),
 (13,"un-population","wb-wdi","只采原件","WDI引WPP只采WPP"),
 (14,"ilo","bls-bea","禁混算","ILO模型vs各国调查失业分标"),
 (15,"sec-edgar","sec-edgar","语义x阿拉丁分工","XBRL阿拉丁/原文语义不重复采"),
 (16,"eu-sanctions","eu-sanctions","语义x阿拉丁分工","EUR-Lex原文语义/名单阿拉丁"),
 (17,"gov-policy-cn","gov-policy-cn","语义x阿拉丁分工","政策事件阿拉丁/原文语义"),
 (18,"ofac","eu-sanctions","合并去重","三名单来源分标(un-sc-sanctions同组)"),
 (19,"eastmoney-coingecko-forbes","fred","对照不作底","非官方C级只对照"),
 (20,"wayback","semantic-legal","调度销账","yml25 vs parser30差5源不新增同名"),
 (21,"semantic-legal","wb-wdi","不重复登记","吸收台账=资讯,地图=采集源"),
 (22,"imf-portwatch","imo","承接","PortWatch承接AIS,不自建原始采集"),
]
def edges():
 return [{"n":n,"from":a,"to":b,"type":t,"rule":r,"from_exists":a in REG_IDS,"to_exists":b in REG_IDS} for n,a,b,t,r in CONFLICT_EDGES]

# 冲突宪法: 引擎边界 + 八维仲裁层
ENGINE_BOUNDARIES={
 "bawei":"仲裁层(引擎之上):融合判定,唯一可出八维判定",
 "aladdin":"采集结构化数落货架,不出判定",
 "semantic":"原文检索/摘要/双路核验副路,不存结构化数不出判定",
 "guanshi":"问答选源呈现,不自采不判定",
 "adjudicator":"数据信任分闸,不定方向",
 "judge":"判官域判定,不采数",
 "trading_shadow":"影子信号,不下单不判定方向",
}
def audit_new_source(src):
 """新源/新引擎接入冲突审计: 未清不接入。src: id/institution/dataset/bawei_dims/overlap_engine/calibre_edge"""
 issues=[]
 if src.get("id") in REG_IDS: issues.append("ID已在注册表:重复建设")
 if not src.get("bawei_dims"): issues.append("未与八维维度对位")
 if src.get("overlap_engine") and not src.get("division"): issues.append("与现有引擎职责重叠未写分工")
 if src.get("same_indicator_as") and not src.get("calibre_edge"): issues.append("同指标多源未登记口径边(禁混算)")
 if src.get("claims_bawei_verdict"): issues.append("引擎结论冒充八维判定:禁止")
 return {"admit":not issues,"issues":issues,"verdict":"过" if not issues else "不过"}

def strip_html(raw):
 raw=re.sub(r"(?is)<(script|style).*?</\1>"," ",raw)
 txt=html.unescape(re.sub(r"(?s)<[^>]+>"," ",raw))
 return re.sub(r"\s+"," ",txt).strip()

def make_card(cls,text,url=None):
 s=next(x for x in SEMANTIC_SOURCES if x["class"]==cls)
 if s["status"]!="verified": raise ValueError(f"{cls}待掌舵人裁,裁前不入卡")
 if len(text)<200: raise ValueError("原文过短/mention-only拒绝")
 sha=hashlib.sha256(text.encode()).hexdigest()
 toks=sorted(set(re.findall(r"[A-Za-z]{3,}|[\u4e00-\u9fff]{2,4}",text.lower())))[:500]
 return {"card_id":f"{cls}:{sha[:12]}","class":cls,"registry_id":s["registry_id"],
  "proposed_id":s["proposed_id"],"url":url or s["url"],"country":s["country"],
  "original_lang":s["lang"],"kind":s["kind"],"sha256":sha,"chars":len(text),
  "excerpt":text[:300],"index_tokens":toks,"shelf_pointer":"全文留货架,卡只指针+摘录+哈希",
  "verdict_label":"原文卡(非八维判定)"}

def fetch_card(cls,timeout=20):
 s=next(x for x in SEMANTIC_SOURCES if x["class"]==cls)
 req=urllib.request.Request(s["url"],headers={"User-Agent":"NexusPrime/1.0 semantic-ingest"})
 with urllib.request.urlopen(req,timeout=timeout) as r:
  raw=r.read().decode("utf-8","ignore")
 return make_card(cls,strip_html(raw))

def search(cards,query):
 q=query.lower(); return [c["card_id"] for c in cards if q in c["excerpt"].lower() or any(q in t for t in c["index_tokens"])]
