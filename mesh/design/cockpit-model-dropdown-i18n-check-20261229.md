# 驾驶舱模型下拉 i18n 本地施工核查（2026-12-29，S1真活）

亲读 S3 下拉接线件 + 占位 i18n 件及 stage 两件（8,045B e19adf7f / 4,588B 4d465cce，亲跑 47/47 绿），亲核发现真缺口并施工超集 stage。本地攒批交指挥官统一推，不推仓、不部署、不用真 Key、不编造模型名。真数不变：sellable=0、charging=false、price=null、purchasable=false、facade_ready=false、三锁 0/19、真数 0/118。判定：本地准备（未部署回读，真数格未翻）。

## 亲核缺口（亲跑复现）

1. `normaliseLocale('constructor')` 误认语种（原型链真值），占位文案变 undefined；`toString` 同形。
2. 单个 id `__proto__` 被误报重复两次（seen 普通对象读原型链），合法名单整表 fail-closed 误杀。
3. 全局 `getLocale()`/`t()` 抛错直接崩 populate；`t()` 回空白串当文案上屏。
4. `placeholderLabel` 非法 state 文案 undefined。
5. `wire` 只听 change：粘贴 Key 不触发下拉重路由；预填 Key 初始不路由（下拉恒空）；getKind 抛错崩。

## 实物（stage：push-stage-s1-model-dropdown-i18n/，超集取代 S3 两 stage 同名件）

| 件 | 目标路径 | 字节 | md5 |
|---|---|---|---|
| public/js/cockpit-model-dropdown.js | public/js/cockpit-model-dropdown.js | 8,744 | e1b31bef… |
| scripts/test-model-dropdown.mjs | scripts/test-model-dropdown.mjs | 6,768 | d21af42f… |

指挥官只推本 stage 两件，S3 push-stage-s3-model-dropdown 与 push-stage-s3-placeholder-i18n 同名件作废勿同推。推前以远端正本重对齐，勿整件覆盖 index.html。

## 施工

- normaliseLocale：hasOwnProperty 判语种 + trim + 全下划线归一（` zh_CN `→zh）。
- readCatalog 重复检：Object.create(null) 映射，`__proto__` 单个合法、重复恰报一次。
- getLocale/t/getKind/wire-getLocale 全 try/catch 回落；t() 空白串回落模块内表；非法 state 回落 empty 态。
- wire：初始即按预填 Key 路由 + change/input 双听。
- 12 语双态文案、语言解析序、t() 表优先、空表不拦保存、model_required 闸、旧键拒全未动。

## 验证（亲跑）

node --check 绿；DOM stub 测试 **62/62**（原 47 + 硬化 15：原型语种拒、trim 归一、proto id 单/重、双钩子抛错回落、空白 t 回落、非法 state、wire 预填/中文占位/input 听/抛错安全）。

## 卡点

模型名单定版归指挥官（空表诚实态不变）；两键并入 i18n.js 正本随 UI 统一轮（并入同批删模块内表防双真相）；部署回读+真 Key 保留域，CF 12:00–20:00 指挥官操作。
