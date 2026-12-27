# 第六批推仓清单（2026-12-27，S4 liudi-batch6-manifest-s4-1227）

生成 2026-12-27 08:52 北京时间。仓头亲核 sb434 fetch 后 origin/main=`0e8ae293`（LIUDI080 敲席信），工作树干净；已推 MANIFEST 86 件。第五批清单（`batch5-manifest-20261227.md`，21 组 39 件 214,849B）截至本件生成尚未推仓，本席已逐件复算其 39 件字节+sha256，漂移 0。本批为第五批清单生成（08:43:12）之后新增未推仓样机增量，主席推仓序：先第五批 39 件、再本批 7 件（含第五批清单本身），合计未推 46 件；落 `mesh/design/prototypes-20261227/` 并更新 MANIFEST.json（mesh-only 不触发 CI）。全部本地样机，未部署、sellable=0、charging=false。

共 4 组、7 件、合计 37,314B，缺件 0。自测本席亲跑：xvalve 13/13、engines 21/21、presence 20/20。

| 组 | 路径（wiki/ 下） | 字节 | sha256 | 复跑命令（wiki/ 下） |
|---|---|---:|---|---|
| 第五批清单 | `batch5-manifest-20261227.md` | 7,061 | `840db9bfcf33f3540146e8ddf25d9fc8a1d54d2c6ac23cb9a9f4e1b25dd21e9b` | —（读件，39 件 sha 已复算漂移 0） |
| X订阅阀门 | `xvalve-proto-20261227.md` | 1,534 | `5ccec17c664efe9776cfbb4cd334cc072d8fe88031d0043bfb6d6c8f103c7711` | — |
| X订阅阀门 | `scripts/xvalve_proto.py` | 6,186 | `8f7b8bada6cf01051a7134cc865211c1f21c53d21b8f734dc3e4126c5f9c201c` | `python3 scripts/xvalve_proto.py --selftest`（13/13） |
| 三引擎器官 | `engines-proto-20261227.md` | 2,204 | `55448c18962d03751d462bcd66ec63c1a28f6ced8da7f58b10d590aaf9110b66` | — |
| 三引擎器官 | `scripts/engines_proto.py` | 9,343 | `8126b00c622850073da80326431f0ce75d560a630ac8715ed2ab4fb1da8b3b4c` | `python3 scripts/engines_proto.py --selftest`（21/21，冻结 c8c31bc0 不变、未跑试跑） |
| 在场心跳 | `presence-proto-20261227.md` | 2,219 | `e9f0ccac2d3a304e2017c0fa144d31a7395b6c65fe1430cb841ef9eda5cc848a` | — |
| 在场心跳 | `scripts/presence_proto.mjs` | 8,767 | `37022c28c592d62502f8ba8b1dd2b4eaa4781bbd880946c6ed5ad420ff7075f0` | `node scripts/presence_proto.mjs --selftest`（20/20） |

注：knock-watch 件截至生成时未落盘，不在本批；其后新交付另起第七批。主席推仓前以 mtime/sha 复核为准，sha 变则重算对应行。仓内复跑路径换 `mesh/design/prototypes-20261227/`。不自销账，待主席推仓、指挥官验收。
