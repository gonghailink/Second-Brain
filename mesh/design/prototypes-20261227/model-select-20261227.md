# 填Key选模型补丁（2026-12-27 S2 liudi-model-select-s2-1227）

判定：选模型补丁逻辑建成实测 13/13，本地准备明标；未套 Jarvis 本体、未部署，真数未翻。待验收，不自销账。

- begin ack 2026-12-27 13:26:37、taken 13:26:38 北京时间，延迟 22.59 秒，latency_unknown=false，开工行 13:26:40 落开关账两行齐；交付行未投不冒充。
- 缺口承接：双协议单框已在位（keyInput 1、占位框内、sk-ant- 识别 claude 其余 openai-compatible、打码用户层 sentToBus=false），模型选择面 Jarvis 与本体均无，定版「只填 Key 选模型」差一半。
- 补丁设计：填 Key→识别协议→按协议出模型下拉（清单走 config 不写死 UI）→默认首个→选模型校验同协议清单内，跨协议/不存在拒；无 Key 不能选；清 Key 同清模型；空清单显无模型不垫数；Key 只打码存用户层不进总线。
- JS 套法：index.html keyBox 加 `<select id="modelSelect">`；app.js 加 MODEL_CATALOG(config)+selectModel(id) 校验+setByoKey 后填充下拉；clearByoKey 清模型。唯一操作人套补丁后验收：选模型下拉出现、跨协议拒、verify 93/93+5/5 不退。
- 实物：scripts/model_select_code.py 2,938B sha256 9c18599a…e4f，自测 13/13 exit 0（无Key拒、claude默认/切换、跨协议拒、openai兼容、短Key拒、清除、config翻判、空清单）。
- sellable=0、charging=false、true_number_flipped=false。

边界：只落本地逻辑+补丁方案，未改 Jarvis/本体，未连真调用，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
