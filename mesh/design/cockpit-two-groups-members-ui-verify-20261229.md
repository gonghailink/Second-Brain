# 驾驶舱双群成员UI本地施工核查（S1真活，本地攒批交指挥官统一推）

时点：2026-12-29 11:44 CST。判定：待补——UI缺口已补+测试亲跑绿，未推仓未部署，facade_ready=false不变，真数格未翻（本地准备）。

亲读：成员正本 config/internal-groups-members.json（daily掌舵人/指挥官/六弟/军师，dev无掌舵人，掌舵人+军师mentionable=false待指挥官定版）；成员核 cockpit-groups-members-core.ts 3,797B（重复id/未知group/空成员fail-closed）；UI internal-groups.js（名单只走GET /cockpit/api/groups/members、无写死回退，index.html双群容器/@输入/发送面齐）。

缺口补齐（UI validMembers与成员核口径对齐）：原UI空名单渲染空白不诚实空、重复id/label不拒、无id成员照渲染。已改：空名单/重复id/重复label/坏id/label空白一律拒→「成员名单暂不可用」诚实空，@钮不渲染。

测试亲跑：新增 push-stage-s1-ui-members/internal-groups-ui.test.cjs 3,523B，node --test 4/4绿（真名单daily4/dev3/@钮4+点击填@指挥官；空/重复/坏id诚实空；接口失败诚实空；ok:false不冒充）。成员核vitest 3/3绿。route测试1文件导入失败：stage缺同批依赖membership模块，推仓须与依赖同批远端重对齐，具名不藏、不冒充全绿。

卡点：指挥官推stage（members核+route+UI+index.html远端重对齐勿整件覆盖）→白天12:00-20:00部署→浏览器回读双群名单/@钮；掌舵人/军师mentionable定版待指挥官。
硬闸：sellable=0、charging=false、price=null、purchasable=false、三锁0/19、真数0/118、facade_ready=false。
