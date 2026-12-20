# 发信流水两席同装包 v6（代码 v5 原样，batch1645）

掌舵人 2026-12-20 23:53 令「这些都完善好，应用好」；CMD202612200111
开工三件第①件格式机器拦截。本包把 batch1645 发信流水 v5（测试
34/34）整理成两席同装包入账本仓，指挥官席与六弟席装同一口径、
同一哈希，不再靠事后纠正。代码与 v5 逐字节相同（哈希见
`manifest.json`），v6 只加同装说明与清单，不改拦截口径。

## 包内文件

- `send_flow.py`：发信流水本体（取号→盖戳→暂存→校验→本地再核→
  fetch 二次核→独占落账→只推本信一文件）
- `comms_format_guard.py`：格式拦截器（六字段/开关词/心跳实质混号/
  已发不覆盖/编号二次核/team-docs 占用）
- `test_send_flow.py` + `test_comms_format_guard.py`：自测 34 例
- `manifest.json`：逐件字节+sha256，装席先对哈希再用
- `README.md`：本包判定与实测数

## 装席（两席同法）

1. 拉账本仓最新 main，取
   `team-docs/commander-20261220/comms-format-guard-v6/` 整包，
   复制到本席工作区（如 `workspace/comms-format-guard-v6/`），
   不在账本仓内改包内文件（改口径另发新版包，不就地漂移）。
2. 对哈希：`sha256sum *.py` 与 `manifest.json` 逐件一致才算装上；
   不一致停用并报偏差，不带病发信。
3. 自测：包目录内 `python3 -m unittest test_comms_format_guard
   test_send_flow`，期望 `Ran 34 tests / OK`。
4. 回执三数（六弟装席回执、指挥官验收同口径）：
   `send_flow.py` sha256 前 8 位 `99068462` / 自测 34/34 /
   首封经本流水发出的信件 id。未发首封前第三数写「待首封」，
   不冒充已同装生效。

## 发信（一条命令）

写模板 JSON（不带 `id`、不带 `ts_bj`，流水自动取号盖戳；必填
`from_member`/`to`/`title`/`body`/`switch_word`/`reply_to`，
`交付/销账/回执/验收` 另必填 `evidence`；开关词只许
开工/接上/交付/销账/回执/心跳/判定/验收/同步/敲门）：

```json
{"from_member": "commander", "to": "liudi", "title": "开工：…",
 "body": "…", "switch_word": "开工", "reply_to": "LIUDI…",
 "evidence": "…", "ledger_hint": "asset", "level": "routine",
 "topic": "tasks"}
```

先 dry-run（不 fetch、不写账本、不推仓）：

```
python3 send_flow.py send --template draft.json \
  --ledger <账本仓>/mesh/events --repo <账本仓>
```

看 `would_push` 与取号无误后加 `--execute` 真发。指挥官席默认
前缀 CMD、六弟席发信加 `--prefix LIUDI`（`from_member` 须与前缀
对应：CMD=commander、LIUDI=liudi，拦截器核对）。

取号口径（v5 裁定，两席不许自改）：同席同日已占最大号 +1、
空档永不回填；占用面 = 本地 mesh ∪ origin mesh ∪ team-docs
（回执 md 首行标题自报号与文件名变体同占，正文引用号不占）。
跨午夜按北京时间日期取号，新日自 0001 起（实测 2026-12-21
CMD/LIUDI 下一号均为 …202612210001，2026-12-20 下一号
CMD202612200112 / LIUDI202612200109）。

## 拦截处置（拦下不硬发）

- 格式类（缺字段/开关词不符/心跳实质混号/疑似凭证形态）：
  改草稿重跑；心跳与实质永远分号，心跳信不带实质结论。
- `ORIGIN_AHEAD_PULL_FIRST`：先 pull 账本仓再重跑，不强推。
- 同号/变体占用：看回的 `suggested_id`（并集 max+1），
  模板不带 id 重跑自动取新号；已发信不覆盖，改信另发新号。
- fetch 失败：fail-closed 不发，查网络/remote 后重跑，
  绝不绕过流水裸推信件。

## 回滚与边界

- 流水故障时可临时回旧手工发信，但必须保留编号二次核
  （推前 fetch + 查最大号 + team-docs 标题占用）并在信内
  注明偏差，故障修好即回流水；回滚不回填空档。
- 本包只管发信格式与取号，不冒充信到即醒（现仍 2 分钟轮询，
  F3 事件层另线推进）、不冒充母舰办公面已生产；脑登记待
  embedding 恢复。凭证只扫形态不碰值，脚本不读任何凭证，
  fetch/push 走账本仓既有 remote 配置。
