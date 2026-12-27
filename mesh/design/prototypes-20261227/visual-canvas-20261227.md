# 可视化画布面补丁副本（2026-12-27）

判定：会员可视化画布面补丁副本实测过，本地准备明标；本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 14:17:13、taken 14:17:15、ledger_start 14:17:16 北京时间，延迟 21.55 秒，latency_unknown=false，两行齐；交付行未投不冒充。
- 仓头 `89ac6721`；本体 `public/index.html` 144,428B sha256 `806470b5…9b0` 施工前后一致未动。/tmp 已满，副本改走工作区 scratch，实测后清理。
- 补丁 `scripts/visual_canvas.patch` 3,671B sha256 `762bfe66…576`：驾驶舱内部面新增 `member-visual-canvas` section（data-internal-only、public 不可见，内部总线直通），八节点目录/订阅/开关/支付/账单/宽限/总线验票/驾驶舱购买可拖排版，七边固定走线，四档价格输入配置驱动不写死，导出先校验（停售/未收费、预留 matrix/call/军师 API 拒、只在驾驶舱购买、会员地址不暴露）后出配置 JSON。
- 副本 147,505B，id 681 唯一重复 0；画布脚本 node --check 过；干净副本 git apply 后逐字节 cmp 一致；本体 git apply --check 过未套入；既有模型 `member_visual_code.py --selftest` 6/6。

缺口谁动：唯一操作人套补丁入本体→配置保存接会员目录唯一源（总线直通）→开画布截图回读才销账；生产卸载切判/真收费/首收归掌舵人。掌舵人不用动手。

边界：只补丁副本实测+落件，未改本体，未部署收费推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
