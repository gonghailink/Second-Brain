# 八维判定 · ORCID（意义引擎第四十二源，2026-12-25）

判定：**过**（源可达/结构真）/ **待补**（gw/阿拉丁送达、成员 API OAuth 凭证取完整检索/写入面）。

- 三角：官方门实查（public API expanded-search 无密钥 HTTP 200 真条目 5 条 × member API api.orcid.org HTTP 403 forbidden 探针明记）× 活源响应（raw-response.json 949B，num-found=31,439）× 前四十一源基线（官方门/目录卡/读回同制）。
- 真条目：affiliation-org-name="Tsinghua University" 前 5 条公开记录：0000-0003-1219-2436 Yi Dai / 0000-0003-4846-4587 Bingqing Shi / 0009-0009-3969-6555 YunFeng Deng / 0000-0003-0833-2117 Fei Xing / 0000-0002-1956-5015 Kexin Lu，机构名均含 Tsinghua University（大小写/后缀变体并存，如 "Tsinghua university"、"Tsinghua University Beijing"，机构名未规范化须随值保留）。email/other-name 字段已剥离不入条目。
- 缺信号明记：num-found=31,439 对单机构量级偏大，检索匹配口径/排序不透明，首页 5 条非代表样本、不可外推机构研究者总数；记录可见性由研究者自控，公开面非全量、姓名/机构为自报未逐条核验；无逐条 licence 字段（CC0 为 ORCID 公开数据整体条款）；expanded-search 只给摘要面，works/affiliations 明细须逐记录读。成员 API 在 OAuth 凭证门后（凭证注册保留域，只登记不擅办）。
- 定位：补全球数据研究者身份登记面，与 OpenAlex/Crossref/Europe PMC（文献面）、ROR 语义面（机构面）互补；ORCID iD 是跨源人物消歧的硬键。
- 边界：未送 gw 总线/阿拉丁、未部署、price=null、sellable=0、真数未翻——链未闭环不销账。
