# 常驻 section 收纳补丁副本实测（2026-12-27）

判定：补丁副本实测过、副本实拍默认面已干净，本体未改、真数未翻，sellable=0、charging=false。

- 开关账 begin ack 2026-12-27 13:48:37 北京时间、taken 13:48:37，延迟 28.31 秒，latency_unknown=false，开工行 13:48:38 两行齐；交付行未投不冒充，不自销账。
- 根因亲核：index.html 共 15 个 section，chatlog 有定位，其余 14 个常驻面（internalGroups/holoStage/erpWorkorders/fiveLights/blueprintReview/groupDigest/adminEntry/weatherFace/groupSearchFace/groupPinsFace/groupThreadsFace/groupAcksFace/groupDutyFace/groupAnnounceFace）无定位、无 hidden、普通流常显，叠在 catRail/chartRail/brainCard/chatlog 上——重拍截图默认面重叠拥挤主因（面板互斥补丁只管 panel 内盒，管不到这 14 面）。
- 补丁（副本 /tmp/section-tidy，patch `scripts/section_tidy.patch` 15,438B sha256 `c4a90bea…aa3e`，index 单行长行致 patch 偏大）：14 面加 `residentFace` 类 + `hidden` 默认全收；CSS 把 residentFace 做成左上抽屉面（absolute、限高滚动、z-index 4）；dock 搜索栏加唯一入口「更多面」按钮（不挤顶部按钮行）开 14 面菜单，点一面互斥只显该面、再点同面收起（app.js 追加 RESIDENT_FACES/showResidentFace/residentFaceBoard，document 守卫，node 可测）。
- 副本亲数：sections 15、hidden sections 0→14、residentBtn 1；副本 index.html 16,875B（本体 15,795B `d8507a8c…aefb` 未动）、app.js 82,334B（本体 80,608B `c8a68ed5…d7f0f` 未动，git status 本体目录干净）。
- 副本亲跑 verify.py exit 0：93/93、5/5 verdict=过，deployed=False charged=False；node 逻辑实测：board count=14/defaultHidden/mutuallyExclusive，开 internalGroups→切 fiveLights→再点收起 open=null。
- 补丁可套用证明：干净副本 `git apply --check` + apply 后 index/app 与补丁副本逐字节 cmp 一致，verify 复跑 5/5 过（patch 头为 a/b 仓内路径，非 /tmp 改名陷阱）。
- 副本实拍 Chromium headless 1440x900：`jarvis-section-tidy-20261227.png` 201,347B sha256 `231d1219…e01`——14 常驻面全收起，中心旋转大脑/星点、左 catRail、右 chartRail、左下 brainCard、dock 输入坞都在面，「更多面」入口在搜索栏右端；与重拍图 323,433B 对照，重叠文字面消失。
- 仍在偏差（本补丁未管）：顶部按钮两行拥挤且第二行压 catRail 标题、天气 `--°` 占位；catRail/chartRail/brainCard 三常驻栏按图纸保留未收纳。
- 缺口谁动：唯一操作人套补丁入本体→重拍截图验收→evidence.json 随新图重生对版，主席验收才销账；顶部按钮收纳另线。掌舵人不用动手。

边界：只副本实测+实拍+落件，未改本体，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。请主席整批推仓。
