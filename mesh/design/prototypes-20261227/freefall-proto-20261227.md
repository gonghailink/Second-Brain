# 手脚器官样机（2026-12-27，S5，代码 liudi-freefall-proto-s5-1227）

判定：本地纯逻辑样机建成并亲跑自测 34/34 过；不装机、不驱动、不接总线、不部署、未收费 sellable=0、price=null、charging=false。不自销账，待指挥官验收。

## 实物
- `wiki/scripts/freefall_proto.mjs` 11,831B，sha256 `e04c83adf2698c2331854bc617e305bb23b9a2f56c5632936a0b43d7d650dee6`
- 复跑：`node scripts/freefall_proto.mjs --selftest` → `selftest ok pass=34 fail=0 switchDefault=off minTier=advanced frame=user_layer sellable=0`，exit 0；`node --check` 过。

## 口径（James 2026-12-25 定版）
- 器官装用户自己电脑、配对+用户同意才入册；未配对设备不可见、不可派任务；解绑即撤销在制任务。
- 开关高级功能（minTier=advanced）默认关 fail-closed：开关关、档位不足一律拒。
- 只读/指导先行：observe/guide 开关开+档位够即可；act（动手）须用户逐任务授权——授权人=设备主人、绑定设备、动作在授权范围、未过期，缺一拒。
- 禁区动作永不委托：输凭证、付款、转账、不可逆删除、改密码、关安全功能，有授权也拒。
- 屏幕帧留用户层：网关只发任务收状态；状态回包带 frame/screenshot/image/screen/pixels 任一字段整单拒（`frame_must_stay_user_layer`），带凭证字段整单拒；审计序列化复核不含帧/凭证键。
- 用户权限=用户 AI 权限：actor 权限超出用户权限集整单拒；他人用户 AI 不能动本机；团队 AI 走同一网关面（同闸）。
- 用户急停：stop 立即撤销在制任务、停机期间派单拒，非主人不能停/恢复/解绑。

## 边界
- 只做本地纯逻辑样机，未装 Freefall、未配对真机、未驱动鼠标键盘、未接总线/会员开关、未改仓内本体、未推仓、未发信、未碰 D1/凭证、未删件、未弹新卡。
- delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。
- 入生产须指挥官排格点名唯一操作人；真机只读观察跑通（libpipewire 等）仍未证，不冒充。
- 仓头亲核：sb434 fetch 后 origin/main=`914ffaf2`，与派单一致；triad all PASS；REFERENCE 24,699B 子弹头 grep 1。
