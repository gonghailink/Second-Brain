# 语义栏目骨架（SOCK-09，先骨架后UI）

掌舵人 2026-12-22 栏目骨架逐个闭环：功能/接口/权限齐，保存好再开发其它栏目，最后统一开发UI。

真数：骨架4件（接口卡+核心+测试+本保存件），测试4/4过，生产接通0/1，UI未贴。

## 四件
- interface-card.json 686B sha256 `25e46ddbf75b234dac211d8e7e41cbcb60b7dbcd781202696fad77a0c48a757e`
- semantic_skeleton.py 1611B sha256 `57e7d909fac42f6c2409c404c2d4edc8434e88e882b5447a70a128210be9cdd1`
- test_semantic_skeleton.py 1050B sha256 `32c590df3e6764a2ea44b2fe2b2ba4a7e5dc58d3e988d5df2119831f545b047c`
- SEMANTIC-SKELETON.md 本件（保存件，哈希见交付回报）

## 骨架口径
- 接口：interface-card.json 机读9键，UI只消费 outputs/fields、呈现 errors。
- 功能：合法门过滤（official_api/mcp/rss/sitemap/open_data/archive/authorized_browser）、确定性本地排序、来源新鲜度+original_lang/user_lang/country 分开不推断。
- 权限/开关：team开、public关（部署验收后才开），public域只见public文档，野门拒。
- 模型链：0跳本地跑通；rerank将来单跳走gw总线，embedding DEGRADED时关键词回退并明标 degraded，不静默冒充语义。
- 保存：本目录四件为保存态，入仓待主席串行窗（同仓撞面），未入仓不冒充。

诚实边界：骨架半枝，未接gw rerank、未部署、UI未贴、盲评未跑；已部署0、可开卖0不变。
