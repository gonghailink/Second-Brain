# 八维判定 GLEIF LEI Records API (2026-12-25)
判定: 过 (源可达/结构真) / 待补 (gw/阿拉丁送达)
- 三角: 官方门实查 (api.gleif.org JSON:API, 无密钥, filter/sort 语法活源验证) x 活源响应 (HTTP 200, goldenCopy 2026-12-24T16:00:00Z, ISSUED 总量 2,027,393) x 前三十二源基线 (官方门/无密钥/目录卡/读回同形)。
- 真条目 5 (最近更新 ISSUED): 한국투자프라임글로벌배당일반사모증권모투자신탁2호(주식) (9884009ERO7RXQDJKN42, KR) / KDB Silicon Valley LLC (988400C1FCMODP83R674, US-CA) / 셀레니언자산운용 주식회사 (988400WRFB76BCL1CF93, KR) / 셀레니언 미국 마켓뉴트럴 오퍼튜니티스 일반사모투자신탁 제1호 (988400Z5P65CJL0CM224, KR) / Fritz Blome Industrieberatung u.-vertretung GmbH (529900QTSD550KCERT66, DE)。entity_status 全 ACTIVE, registration_status 全 ISSUED, last_update 2026-12-24。
- 基线对照: 本源补全球数据法人身份面 (LEI 全球法人识别), 与 SEC EDGAR 公司申报面、OpenCorporates 类公司登记面互补; LEI 20 位结构与 ISO 17442 口径一致。
- 缺信号明记: 无逐条 licence 字段 (GLEIF 条款署名口径登记在卡); legalName 含韩文原文须保留语言标记不擅译; 最近更新排序样本偏新注册/续期实体, 非全量代表样本; 关系数据 (parent/child) 须另走 relationship-records 端点, 本格未抓。
- 边界: 未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻, 链未闭环不销账。
