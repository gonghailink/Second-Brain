# 采集 ubuntu-slim 核验 (batch585, 2026-12-20)

判定: **工具面过 / 预算算术过 / 真跑待探针 / 一处口径须修正**。未改 workflow、未点火、未推仓。

## 一手依据
- 官方镜像清单 actions/runner-images `images/ubuntu-slim/ubuntu-slim-Readme.md`
  (image 20261213.83.1, 本席 2026-12-20 抓): Ubuntu 24.04.5 LTS,
  Python 3.12.3 / Node 24.24.0 / Git 2.56.1 / jq 1.7 / yq 4.55.1 /
  curl / wget / unzip / zip / sqlite3 / gh / gcc / make / pip 全部预装。
- 规格定价 (GitHub 官方口径, 2026-11/12 多源复核一致): slim = 1 vCPU /
  5 GB / 14 GB 容器, **$0.002/min**; 标准 Linux 2 vCPU / 8 GB $0.006/min,
  单价恰 1/3。每 job **向上取整到整分钟**计费。**job 硬上限 15 分钟**,
  超时被杀; 无 Docker daemon (镜像有 docker client, daemon 不可用)。
- 注册表正本 batch485 v5 一手读: 快道 15 源 = 12 eligible + 3 待授权
  (eia / iaea-pris / wfp)。
- 现行 workflow 一手读: aladdin-daily harvest 注释实测 ~70min 窗;
  ingest 25 源 curl 串行每源上限 150s; aladdin-adsb 每小时 node 采样。

## 核验结果 (slim_verify.py 实跑, test 8/8)
- 快道 15/15 源工具齐: 11 源 curl 直跑, adsb node+git, gov-policy-cn
  python3+curl, ecmwf python3+pip (cdsapi 需 pip install, 计入轮内分钟)。
  免 setup-node (预装 Node 24) / setup-python, 省每轮 1-2 计费分钟开销。
- 预算: 4轮/日 × 15 slim分钟 = 1,800 slim分钟/月 = **600 标准等效恰压档**
  ($3.60/月); 4轮×10分钟=400 等效; 4轮×5分钟=200 等效。增量轮做进
  10 分钟内则档位有 1/3 余量。
- **harvest 全量不可迁 slim**: ~70min >> 15min 硬上限。迁 slim 的只是
  快道增量轮 / adsb 采样 / eu-fsd 探针类短 job; harvest/ingest 全量留标准机。
- adsb 小时采样警告: 24 job/日, 整分钟取整下每 job 计费 2 分钟 =
  1,440 slim分钟/月 = 480 标准等效, 独占采集档 80%。迁 slim 前先实测
  单次时长; 若 ≥2 计费分钟, 须降频/并轮/单独记账, 不许默默吃档。

## 口径修正 (报指挥官)
注册表/batch478 三轮回退写「slim ≤20 实际分钟/轮」——**单 job 做不到**:
slim 硬上限 15 分钟, 20 分钟预算只能拆 2 个 job (如美东/美西各一) 或
封顶 15 分钟 (3轮×15=450 等效, 反而省档)。建议改口径: 三轮单轮
≤15 slim分钟单 job, 超出拆 job 并按 job 数计账。4 轮口径 ≤15 不受影响。

## 待补
- 真跑探针: `collection-slim-probe.yml.draft` 已备 (工具面+快道四源探活,
  timeout-minutes 14 自封顶), workflow 推送须 workflow 权限凭证 +
  dispatch 实测分钟入仓, 才算 slim 逐件验闭环 (六弟 #258 slim 48s 仍转述层)。
- ingest/adsb 典型时长实测; 12 月余 11 天真实分钟月底复核档位 (既定)。
- 1 vCPU 串行慢 (第三方实测同活 1.6-3x, relay 层): 增量轮并行抓取控时长。

实物: slim_verify.py 5,978B / test_slim_verify.py 907B (8/8) /
slim-verify-result.json 5,574B / collection-slim-probe.yml.draft 1,424B。
凭证扫描: 本目录无凭证值 (探针只探无钥匙公开入口)。
