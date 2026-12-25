# 八维判定 Companies House Free Company Data Product (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达、API 密钥取实时检索面)
- 三角: 官方门实查 (API api.company-information.service.gov.uk 无密钥实探 HTTP 401 Empty Authorization header, 密钥注册属保留域不擅办; 官方 bulk 门 download.companieshouse.gov.uk en_output.html 列 BasicCompanyData-2026-12-24 分 7 片) x 活源响应 (part1 Range bytes=0-262143 HTTP 206, 全包 73,153,976B, Last-Modified 2026-12-24, 切片部分解压得 CSV 2,803 行) x 前三十三源基线 (官方门/目录卡/读回同形, 与 BIS bulk、OpenCorporates sitemap 同为密钥门旁的官方 bulk 合法门)。
- 真条目 5 (part1 CSV 头部): ! LTD (08209948, Active, 2012) / !ABRIDGE TAX LTD (16092999, Active, 2024) / !BIG IMPACT GRAPHICS LIMITED (11743365, Active, 2018) / !FE NETWORK LIMITED (16873705, Active, 2025) / !NFLECTION ADVISORY LIMITED (15073164, Active, 2023)。全 Private Limited Company / United Kingdom, 带 IncorporationDate、PostTown、SIC。
- 基线对照: 本源补全球数据英国公司登记面 (Companies House 法定登记册), 与 SEC EDGAR 美国申报面、GLEIF 法人身份面、OpenCorporates 标识面互补; CompanyNumber 8 位结构与登记口径一致。
- 缺信号明记: 样本为 part1 按公司名排序头部 (! 开头), 非随机/非全量代表; raw 为 Range 切片 262,144B 非整包 (整包 73MB 未整下, 切片明标); bulk 为 2026-12-24 日快照非实时, 实时检索/单公司详情须 API 密钥; 无逐条 licence 字段 (OGL v3.0 署名口径登记在卡); 注册地址只取 PostTown, 详细地址行未入条目。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
