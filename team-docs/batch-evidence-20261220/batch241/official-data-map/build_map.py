#!/usr/bin/env python3
"""全球官方机构数据地图生成器 batch241。数据为编目登记，probe 字段来自 2026-12-20 一手实拉。"""
import csv, json, pathlib
# 字段: id,域,机构,数据集,价值面,硬数据,入口,钥匙,频率,覆盖,许可,波次,已有状态,冲突/重复检查,probe
E=[
# 宏观债务
("wb-ids","宏观债务","世界银行","IDS 国际债务统计(债权人矩阵)","观势/八维/生存","A","api.worldbank.org/v2/sources/6 四维路径","无","年度(秋发布+刷新)","134中低收入债务国×304债权人","CC BY 4.0",1,"已采(batch238/239落架68795行)","与ingestWB同机构不同数据集:WB=WDI宏观指标,IDS=债务矩阵,只留此入口采债务,不重复","200实拉,巴基斯坦欠中国22.385十亿对平截图"),
("wb-wdi","宏观债务","世界银行","WDI 世界发展指标","观势/八维","B","api.worldbank.org/v2/country/{}/indicator/{}","无","年度","全球217经济体","CC BY 4.0",1,"已采(ingestWB)","同机构与IDS分工见上;与IMF WEO同指标(GDP/人口)分源标注禁混算","200,421B样本"),
("imf-weo","宏观债务","IMF","WEO 世界经济展望(政府债务/GDP等)","观势/八维/交易","B","api.imf.org/external/sdmx/2.1/data/WEO","无","半年(4/10月,含预测)","全球含发达","IMF条款,注明出处",1,"已采(ingestIMF debt_gdp+batch240落架416行)","与IDS/BIS三口径禁混算(batch240混算闸);中国90.5%广义口径≠财政部显性","200,GDD dataflow 550B"),
("imf-gdd","宏观债务","IMF","GDD 全球债务数据库","观势/八维","B","api.imf.org SDMX IMF.FAD/GDD 2.0.0","无","年度","全球部门债务","IMF条款",2,"已登记未采(batch239核入口)","与WEO同机构:WEO=政府债务主采,GDD=部门拆分补充,不双采同指标","200 dataflow实拉"),
("bis-tc","宏观债务","BIS 国际清算银行","WS_TC 非金融部门信贷/GDP+DSR偿债比","观势/八维/交易","A","stats.bis.org/api/v2/data/dataflow/BIS/WS_TC/2.0","无","季度","主要经济体25-44国","BIS条款注明出处",1,"已采(batch240落架3220行)","与IDS/WEO禁混算;WS_TC须2.0版旧版回空","200,1861B CSV样本"),
("bis-ids-sec","宏观债务","BIS","国际债务证券/跨境银行债权(WS_DEBT_SEC2/WS_LBS)","观势/交易","A","stats.bis.org/api/v2","无","季度","全球发行人/银行","BIS条款",2,"全新","与IDS债权矩阵互补(证券持有vs贷款),口径分标","待核(同域入口已活)"),
("oecd","宏观债务","OECD","国民账户/政府债务/先行指标CLI","观势/八维","B","sdmx.oecd.org/public/rest","无(限流)","月/季","38成员+伙伴","OECD条款",2,"全新","与Eurostat欧洲数据重叠:OECD采成员国深账,Eurostat采欧盟高频,不双采同指标","200,dataflow清单200KB截断"),
("ust-fiscal","宏观债务","美国财政部","FiscalData 国债/财政收支","交易/生存","A","api.fiscaldata.treasury.gov","无","日/月","美国","公共领域",1,"已采(ingestUST,yml25外额外5源之一)","与TIC同机构分工:Fiscal=债存量,TIC=跨境持有","待核(在役)"),
("tic","宏观债务","美国财政部","TIC 跨境证券持有(谁持有美债)","观势/交易","A","ticdata.treasury.gov","无","月","各国持有美国证券","公共领域",1,"已采(ingestTIC)","与IDS债权矩阵对照:美债持有≠外债,分标","待核(在役)"),
# 贸易海关
("un-comtrade","贸易海关","联合国","Comtrade 全球贸易(HS商品×伙伴国)","观势/八维/交易","A","comtradeapi.un.org/public/v1/preview(全量需钥匙)","预览无/全量要","月/年度","200+报告国","UN条款",1,"全新","与ingestCustoms(中国海关)互补:Comtrade=全球双边镜像,海关=中国一手;同流向两数分标查假","200预览,美2023出口TOTAL 957B"),
("wto","贸易海关","WTO","贸易统计/关税/争端","观势","B","api.wto.org/timeseries/v1","要(免费注册)","年度","成员国","WTO条款",2,"全新","与Comtrade重叠总量:WTO只采关税/规则面,不采流量","401无钥匙实证"),
("customs-cn","贸易海关","中国海关总署","进出口总值/商品/伙伴","观势/交易","A","customs.gov.cn","无","月","中国","官方公开",1,"已采(ingestCustoms,yml外额外源)","与Comtrade镜像对照见上","待核(在役)"),
("eurostat-trade","贸易海关","Eurostat","Comext 欧盟贸易","观势","A","ec.europa.eu/eurostat/api","无","月","欧盟27国","Eurostat开放许可",2,"已有(ingestEurostat采物价宏观,贸易未采)","同机构扩数据集,不新开入口","200 HICP样本3981B入口活"),
# 能源
("iea","能源","IEA 国际能源署","石油市场/能源平衡/库存","交易/观势","B","iea.org 数据产品(多为付费/API钥匙)","要/付费","月","全球","付费许可",3,"全新","与EIA/OPEC三方对照;付费面先备查不采,免费报告走语义核验","400无钥匙实证"),
("eia","能源","美国EIA","石油/天然气/电力(库存产量价格)","交易","A","api.eia.gov/v2","要(免费)","日/周/月","美国+全球部分","公共领域",1,"全新","与IEA/OPEC对照查假;Brent等价格与现有行情源分标","403无钥匙实证,需注册钥匙"),
("opec","能源","OPEC","MOMR 月报(产量/需求)","交易/观势","B","opec.org MOMR PDF","无","月","成员国产量","公开报告",2,"全新","PDF非API,语义引擎抽数+人工核,不进结构化主采","403直拉PDF被挡"),
("irena","能源","IRENA","可再生能源装机/发电","观势","B","pxweb.irena.org/pxweb/api/v1","无","年度","全球","CC BY",3,"全新","与IEA可再生面重叠,备查","连接被关,待核"),
("iaea-pris","能源","IAEA","PRIS 核电反应堆状态","观势/生存","A","pris.iaea.org","无","日","全球核电站","公开",3,"全新","无重复","待核"),
# 航运航空
("unctad","航运航空","UNCTAD","海运统计/港口连通性LSCI/船队","观势/八维","B","unctadstat-api.unctad.org","无","年度","全球港口国","UN条款",2,"全新","与SCFI运价/ADSB物理量互补","400路径待核"),
("imf-portwatch","航运航空","IMF PortWatch","咽喉要道/港口日度船舶活动(AIS派生)","观势/交易/生存","A","services9.arcgis.com ArcGIS FeatureServer","无","日","全球咽喉+港口","IMF条款",1,"全新","与ingestADSB(航空)同为物理量硬数据;与SCFI运价对照","200,3414B样本"),
("imo","航运航空","IMO 国际海事组织","GISIS 船舶/事故/公约","生存","B","gisis.imo.org","部分要注册","不定期","全球船舶","公开部分",3,"全新","与PortWatch分工:IMO=登记事故,PortWatch=流量","200首页63KB,数据面待核"),
("iata","航运航空","IATA","航空客运/货运统计","观势","B","iata.org(付费报告为主)","付费","月","全球航司","付费",3,"全新","与ingestCAAC/ADSB对照;付费备查,免费新闻稿语义核","待核"),
("caac","航运航空","中国民航局","民航运输量","观势","A","caac.gov.cn","无","月","中国","官方公开",1,"已采(ingestCAAC)","与ADSB物理架次双路对照","待核(在役)"),
("adsb","航运航空","ADS-B 公开网","航班架次物理量","八维硬数据","A","adsb.* 现有通道","现有","日","全球航班","源条款",1,"已采(ingestADSB)","非官方机构但物理硬数据,保留;与IATA/CAAC对照","待核(在役)"),
("mot-cn","航运航空","中国交通运输部","港口吞吐/交通运输量","八维硬数据","A","xxgk.mot.gov.cn","无","月","中国港口","官方公开",1,"已采(ingestMOT)","与PortWatch中国港口对照","待核(在役)"),
("scfi","航运航空","上海航运交易所","SCFI 集装箱运价指数","交易","A","现有通道","现有","周","上海出口航线","源条款",1,"已采(ingestSCFI)","运价≠流量,与PortWatch分标","待核(在役)"),
# 农业粮食
("fao","农业粮食","FAO","FAOSTAT 产量/贸易/粮价指数","观势/生存","B","fenixservices.fao.org/faostat/api/v1","无","月/年度","全球245地区","CC BY",1,"已采(ingestFAO)","与USDA同商品两数分标对照","521入口故障实证,需复核新入口"),
("usda","农业粮食","USDA 美国农业部","PSD 全球供需/WASDE/出口销售","交易/生存","A","apps.fas.usda.gov/psdonline(下载包)/API需钥匙","部分要","月/周","全球主要农产品","公共领域",1,"全新","与FAO分工:USDA=供需预测快,FAO=统计年鉴慢","200下载页2303B,数据包待核"),
("wfp","农业粮食","WFP 世界粮食计划署","饥饿地图/粮价监测","生存","B","hungermap.wfp.org API","无","日/月","脆弱国家","公开",3,"全新","与FAO粮价互补","待核"),
# 金融市场
("fred","金融市场","美联储 FRED","美国宏观金融序列(利率/CPI/GDP)","交易/观势","A","fred.stlouisfed.org(FRED_SERIES)","现有通道","日/月","美国+国际","FRED条款",1,"已采(ingestFRED)","csv直拉403,走现有通道不新开;与BLS/BEA原始源同数分标","403 csv实证"),
("ecb","金融市场","ECB 欧洲央行","欧元区利率/货币/银行统计","交易","A","data-api.ecb.europa.eu/service/data","无","日/月","欧元区","ECB开放许可",2,"全新","与Eurostat分工:ECB=货币金融,Eurostat=实体统计","超时20s未通,待复核"),
("sec-edgar","金融市场","SEC","EDGAR 申报/XBRL财务/13F","交易/观势","A","data.sec.gov/api/xbrl","无(须UA标识)","实时","美国上市公司","公共领域",1,"已采(ingestSEC)+语义us-sec已核8/9之一","结构化归阿拉丁,申报原文归语义引擎,同源两面不重复采","200,Apple Assets 20242B"),
("cftc","金融市场","CFTC","期货持仓 COT","交易","A","publicreporting.cftc.gov","无","周","美国期货","公共领域",1,"已采(ingestCFTC)","持仓面独一份,与价格源分标","待核(在役)"),
("pboc","金融市场","中国人民银行","货币/社融/储备","观势/交易","A","pbc.gov.cn","无","月","中国","官方公开",1,"已采(ingestPBOC)","与SAFE外汇分工","待核(在役)"),
("safe","金融市场","中国外汇管理局","外汇储备/跨境收支","观势","A","safe.gov.cn","无","月","中国","官方公开",1,"已采(ingestSAFE)","与PBOC储备数对照分标","待核(在役)"),
("rbi","金融市场","印度央行 RBI","周统计WSS/黄金储备","观势","A","rbi.org.in","无","周","印度","公开",1,"已采(ingestRBI)","央行储备面模板,可扩其他央行","待核(在役)"),
("shfe-lme","金融市场","SHFE上期所/LME","金属价格库存","交易","A","shfe.com.cn/westmetall(LME代理)","无","日","中/全球金属","源条款",1,"已采(ingestSHFE/ingestLME)","LME走代理非官方直连,标注代理口径","待核(在役)"),
("nbim","金融市场","挪威主权基金 NBIM","持仓/收益","观势","A","nbim.no","无","季/年度","全球持仓","公开",1,"已采(ingestNBIM)","中东主权基金(ADIA/PIF等)预研在ALADDIN_SOURCES_RESEARCH未采","待核(在役)"),
("eastmoney-coingecko-forbes","金融市场","东财/CoinGecko/Forbes","中国财经/加密行情/榜单","交易","C","现有通道","现有","日","中/全球","源条款",1,"已采(ingestEastmoney/Coingecko/Forbes)","非官方源,硬数据等级C,只作对照不作底","待核(在役)"),
("frankfurter","金融市场","Frankfurter(ECB汇率派生)","汇率","交易","B","api.frankfurter.dev","无","日","全球货币","开放",1,"已采(ingestFRX)","ECB官方汇率的派生口,ECB直采后可退役此口","待核(在役)"),
# 人口就业
("ilo","人口就业","ILO 国际劳工组织","ILOSTAT 就业/失业/工资","观势/生存","B","rplumber.ilo.org/data/indicator","无","年度/季","全球","CC BY",2,"全新","与各国统计局失业率分标(模型估算vs调查)","400参数待核"),
("un-population","人口就业","UN Population Division","世界人口展望WPP","观势/生存","B","population.un.org/dataportalapi","无(部分要token)","两年一版","全球","UN条款",2,"全新","与WB WDI人口同源(WDI引WPP),只采WPP原件不双采","200,324B样本"),
("unhcr","人口就业","UNHCR","难民/流离失所统计","生存/观势","B","api.unhcr.org/population/v1","无","年度","全球","公开",2,"全新","无重复","200,2023难民31,637,408样本"),
("stats-cn","人口就业","中国国家统计局","CPI/PPI/工业/发电量","观势/八维","B","stats.gov.cn","无","月","中国","官方公开",1,"已采(ingestStats)","发电量为硬物理量;与PBOC/海关对照","待核(在役)"),
("ons-uk","人口就业","英国ONS","英国经济人口统计","观势","B","api.beta.ons.gov.uk/v1","无","月","英国","OGL",3,"全新","各国统计局模板:先英/日/德三家","200,1590B样本"),
("bls-bea","人口就业","美国BLS/BEA","就业CPI/GDP原始发布","交易","A","api.bls.gov/api.bea.gov","要(免费)","月/季","美国","公共领域",2,"全新","与FRED同数:FRED已聚合,原始源只作修订对照不双采主线","待核"),
# 健康
("who-gho","健康","WHO","GHO 全球健康指标(预期寿命/疾病)","生存/观势","B","ghoapi.azureedge.net/api","无","年度","全球194国","CC BY-NC-SA",2,"全新","与语义cn-health(医保政策原文)分工:WHO=指标,语义=法规文本","200,688B样本"),
("who-outbreak","健康","WHO","疾病暴发新闻DON","生存","B","who.int RSS/页面","无","事件","全球","公开",3,"全新","文本面归语义核验,结构化事件登记归阿拉丁","待核"),
# 气候气象
("noaa-nws","气候气象","NOAA/NWS","美国气象预警/观测","生存","A","api.weather.gov","无(须UA)","小时","美国","公共领域",2,"全新","与WMO全球面分工","200,3913B样本"),
("noaa-climate","气候气象","NOAA NCEI","全球气候异常/ENSO","观势/生存","B","ncei.noaa.gov 数据服务","部分要token","月","全球","公共领域",2,"全新","与ECMWF再分析分标(观测vs模型)","待核"),
("ecmwf","气候气象","ECMWF","ERA5再分析/预报","生存/交易(农业能源)","B","cds.climate.copernicus.eu","要(免费注册)","日/月","全球","Copernicus许可",3,"全新","模型数据硬等级B,标注非观测","待核"),
("wmo","气候气象","WMO 世界气象组织","全球气候状态/台站","生存","B","wmo.int 报告/数据门户","无","年度","全球","公开",3,"全新","报告面语义核验为主","待核"),
# 工业科技
("wipo","工业科技","WIPO","专利/商标申请统计","观势","B","wipo.int/ipstats","无","年度","全球","公开",3,"全新","与各国专利局分标","404路径待核"),
("itu","工业科技","ITU 国际电联","ICT指标(互联网/移动覆盖)","观势","B","itu.int 数据门户","无","年度","全球","公开",3,"全新","与WB WDI ICT指标同源对照","待核"),
("unido","工业科技","UNIDO","工业生产/制造业增加值","观势","B","stat.unido.org","无","月/年度","全球","公开",3,"全新","与ingestCCMA/CAAM(中国工程机械/汽车)互补全球面","待核"),
("ccma-caam","工业科技","CCMA/CAAM","工程机械销量/汽车产销(硬物理量)","八维硬数据","A","cncma.org/caam.org.cn","无","月","中国","行业协会公开",1,"已采(ingestCCMA/ingestCAAM)","协会非政府,物理量硬,保留标注","待核(在役)"),
# 地矿
("usgs","地矿","USGS 美国地质调查局","地震/矿产商品年鉴","生存/交易","A","earthquake.usgs.gov/fdsnws","无","实时/年度","全球","公共领域",2,"全新","矿产面与SHFE/LME价格对照(供给vs价格)","200,2024-01-01地震count=471"),
("iea-critical-minerals","地矿","IEA","关键矿产供需","观势/交易","B","iea.org 报告","部分付费","年度","全球锂钴镍等","报告公开部分",3,"全新","与USGS矿产年鉴对照","待核"),
# 制裁法规
("ofac","制裁法规","美国OFAC","SDN制裁名单","生存/合规","A","treasury.gov/ofac/downloads/sdn.csv","无","事件更新","全球名单","公共领域",1,"全新","与EU/UN名单三方合并去重,来源分标","200,CSV截断200KB样本"),
("eu-sanctions","制裁法规","欧盟","制裁名单(FSD)/EUR-Lex法规","生存/合规","A","eur-lex.europa.eu+制裁数据库","无","事件","欧盟名单","EU开放许可",2,"已有(语义eu-trade已核,EUR-Lex原文面)","名单结构化归阿拉丁,法规原文归语义,不重复","待核"),
("un-sc-sanctions","制裁法规","UN安理会","制裁名单","生存","A","un.org/securitycouncil 制裁名单XML","无","事件","全球","公开",2,"全新","与OFAC/EU合并去重","待核"),
("gov-policy-cn","制裁法规","中国政府网/发改委","政策文件","观势","B","sousuo.www.gov.cn/ndrc.gov.cn","无","日","中国","官方公开",1,"已采(ingestGovPolicy/ingestNDRC)","文本面与语义long-cn/cn-tax等分工:阿拉丁登记事件,语义存原文","待核(在役)"),
("semantic-legal","制裁法规","语义官方源9类","cn-tax/us-labor/cn-court/us-housing/cn-health/eu-trade/long-cn/us-sec/long-en","语义核验","B","各官方站原文","无","版本更新","中/美/欧","官方公开",1,"已登记(8/9已核,long-en待裁,真卡0)","与阿拉丁同机构(SEC/EUR-Lex/gov.cn)分工:原文语义/结构化阿拉丁,禁双采同件","已核记录在册"),
("wayback","制裁法规","Internet Archive","Wayback存档快照(证据)","证据","B","archive.org","无","日","全球网页","源条款",1,"已采(ingestWayback,yml外额外源)","证据面非数据面,保留","待核(在役)"),
]
rows=[dict(zip(["id","domain","institution","dataset","value_use","hard_level","entry","key_required","frequency","coverage","licence","wave","existing_status","conflict_check","probe"],r)) for r in E]
base=pathlib.Path(__file__).parent
(base/"official-data-map.json").write_text(json.dumps({"generated":"2026-12-20","classification":"阿拉丁采集源主采,意义引擎核验副路,用户多源接入为出口非入口","count":len(rows),"entries":rows},ensure_ascii=False,indent=1))
with open(base/"official-data-map.csv","w",newline="") as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print(len(rows))
