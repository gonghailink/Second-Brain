# 模型登记样机 · S4（2026-12-27 北京时间）

代码 `liudi-model-registry-proto-s4-1227`，S4。只收尾、不弹新卡、不自销账，待指挥官验收。
开工登记：ack 2026-12-27 07:48:19、taken 07:48:20 北京时间，真延迟 48.11 秒，latency_unknown=false，开关账开工行 07:48:22。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、工作树脏 0；triad all PASS；REFERENCE 24,659B、子弹头 grep 命中行126（08:00 窗再核）。

## 判定

本地样机建成并亲跑过——登记面字段白名单+凭证字段硬拒+总线调用闸 fail-closed；未接总线、未部署、未收费 sellable=0、charging=false。

## 实物

- 脚本 `wiki/scripts/model_registry_proto.mjs` 8,912B，sha256 `4bc345ec…ca63`；`node --check` 过。
- 亲跑 `--selftest` exit 0：`selftest ok pass=29 fail=0 fields=9 seedSwitch=off sellable=0`。
- 无参亲跑输出登记表首行 JSON（见下），exit 0。

## 登记面口径

- 字段白名单恰 9 个：`id/provider/model/purpose/forbidden/switchOn/scope/minTier/note`，白名单外字段整行拒（`field_not_whitelisted`）。
- 凭证值字段硬拒：字段名命中 `key|token|secret|password|passwd|credential|auth|bearer|cookie|session`（含嵌套）即 `credential_field_rejected`，登记面永不存凭证值；序列化复核不含凭证字段名。
- 开关默认关：登记不带 `switchOn` 或非 `true` 一律关，须显式开。
- 用途与禁区重叠拒登记；scope 只认 `team/user/public`，档位只认 `free/entry/medium/advanced`。

## 首行（英伟达大模型）

- `nvidia / bus-large-model`，用途 `draft/analysis`（只起草分析），禁区 `money/payment/state_write/credential/legal_final`（不碰钱、不写状态），备注原文「英伟达大模型：只起草分析、不碰钱不写状态」。
- `switchOn=false`、`scope=team`、`minTier=medium`。

## 总线调用闸（canCall，fail-closed）

判定序：未知模型拒 → 开关关拒（`switch_off`）→ 用途缺失拒 → 禁区用途拒（`forbidden_purpose`）→ 非登记用途拒 → 档位不足/非法档位拒（`tier_insufficient`）→ scope 不符拒（team 行只许 team 调用）。全过才 `allowed=true`，回模型名不回任何凭证。

自测 29 项覆盖：首行四项、开关关拒、开后 draft/analysis 放行、money/state_write 禁区拒、非登记用途拒、档位不足与非法档位拒、scope 不符拒、未知模型拒、用途缺失拒、再关拒、凭证字段五式硬拒（api_key/token/嵌套 secret/password）、白名单外字段拒、缺字段拒、用途禁区重叠拒、坏 scope/坏档位拒、合法登记默认关、重复 id 拒、序列化干净。

## 边界

只做本地样机，未改仓内本体、未接总线、未部署、未收费、未推仓、未发信、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0、charging=false，embedding 仍 DEGRADED。入开关表/总线调用闸正式接线唯一操作人待指挥官排格。
