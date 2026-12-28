# 驾驶舱模型清单配置源准备（2026-12-28 夜，S1）

图纸行：用户模型双协议一 Key 框，识别协议后选模型。承双协议合一（核改严 66c06101、
UI 换调核 322c8b6a、placeholder i18n fd8e8f17），欠接只剩模型清单配置源+真 Key 实测。
本件只备配置源施工单，不改代码、不部署、不真调付费 Key。
真数不变：sellable=0、charging=false、price=null、purchasable=false、facade_ready=false、三锁 0/19。

## 一、现状亲核

- UI 读 `window.DUALPROTO_MODELS`，无注入恒 `{claude:[],'openai-compatible':[]}` 空表；
  下拉只剩 Select model，model 恒空。合一后协议名已改 `claude-native`，配置键须同名，
  旧 `claude` 键残留会让 Claude 面清单恒空——施工第一核对项。
- 清单为空时保存不拦（`length&&!includes` 才拒 model_required），即现在能存 Key 不能选模型，
  不冒充可选。清单非空后未选模型具名拒，逻辑已在位，只差供数。
- 仓内无模型清单正本：无 config 文件、无总线接口供数、无会员档位映射。数值不写死纪律下，
  模型名更不能写死进 UI——模型上下线快，写死即过期冒充。

## 二、配置源三路对照（待指挥官定版，推荐 A+B）

| 路 | 供数方 | 优点 | 风险/代价 |
|---|---|---|---|
| A 仓内配置正本 | `config/model-catalog.json` 随仓版控，构建期注入 DUALPROTO_MODELS | 可审计、可回滚、离线可用、零运行时依赖 | 更新要发版；清单时效靠人工维护 |
| B 总线只读接口 | gw 挂 `/api/model-catalog`，驾驶舱拉取，失败回退 A | 更新不发版；与会员开关同面可按档过滤 | 多一运行时面；接口未建；失败态须 fail-closed 回退空表不猜 |
| C 用户自填模型名 | 下拉旁加自由输入 | 零维护、长尾模型全覆盖 | 拼写错无校验；与「选模型」图纸体验不符；只能作补充不能作主路 |

推荐：A 作正本先行（本轮可施工），B 后续挂总线时 A 转回退缓存，C 作「其它」补充项
（自填须过字符闸 `\x21-\x7e`、长度 1–128、具名拒因，与 Key 闸同纪律）。

## 三、配置正本契约（A 路施工照此）

```json
{
  "version": "2026-12-28",
  "source_note": "人工维护，模型上下线改此件同轮更新 version",
  "models": {
    "claude-native": [],
    "openai-compatible": []
  }
}
```

- 键名与核协议名逐字一致：`claude-native` / `openai-compatible`，旧 `claude` 键禁止出现，
  验收 grep 旧键=0。
- 每项只许字符串模型 id；空数组合法（=未供数，下拉空、保存不拦、明标未选模型），
  禁止塞占位假名冒充可选。
- 清单内容本身（放哪些模型）属产品定版，待指挥官给名单；本件不编造模型名充数。
- 注入方式：构建期把正本生成 `window.DUALPROTO_MODELS` 注入页头，UI 读法不变；
  禁止手抄第二份进 app.js（单一真相同合一契约）。
- 校验脚本随件：JSON 可解析、两键齐、无旧键、项为非空字符串、无重复，
  任一不过构建 fail-closed 注入空表+具名日志，不带病上线。

## 四、施工步序（名单定版后同轮）

1. 落 `config/model-catalog.json`（指挥官名单）+ 校验脚本，本地实跑绿。
2. 构建注入 DUALPROTO_MODELS，grep 旧 `claude:` 键=0、判定点 `sk-ant-`=1 不退。
3. node 实跑：两协议下拉填充数=清单数、未选模型 model_required 具名拒、
   选清单外模型拒、空清单保存不拦四例绿。
4. Jarvis verify 93/93 不退；推仓 plumbing 零删除、ls-remote 回读。
5. 部署重拍另等窗口；真 Key 实测保留域等掌舵人给票，不在本单。

## 五、卡点/谁动

- 模型名单定版：指挥官（放哪些、默认选哪个、是否按会员档过滤）。
- B 路总线接口：挂 gw 另件，部署保留域，本单不碰。
- 名单未到前清单保持空表诚实态，不写死、不编造、不冒充可选。
