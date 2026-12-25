# freefall 端侧配对包真样本证据
判定：过（本地真样本六标准全过，非定版、非装机、非接 gw 生产）。
承接：EVAL.md 施工图第3步；trial-dryrun 15/15；bus-adapter 29/29。模块化导入同制：端侧器官配对模块注册进总线，非整包吞。
实物：pairing.py 9499B sha256 c53bff77dfe2db007ca2d13581dcaebdff2b1d0ada577390645e980ab3e7662d；probe.py 6739B；results.json 3130B；verify_readback.py 1937B；propose.md 1679B（判定跑前写死）；install-manifest.json 1141B；device-config.template.json 409B；README-pairing.md 837B。
实数：probe 31/31 ALL PASS，独立读回 9/9 ALL PASS（复跑幂等）。
覆盖：配对码公开前缀定位+秘密段哈希存储（明文不落服务端）、一次性/过期/复用拒绝、错码5次锁定且锁定后正确码拒绝；设备密钥只回端侧一次、服务端只存哈希+指纹、审计/配置无明文；三平台官方源+SHA256SUMS 核验清单哈希可验；默认 guide/dry-run 天花板/drive_opt_in=false/帧 never_upload；逐级授权（background 须主人确认+entry 起、drive 须主人确认+medium 起+端侧 opt-in、降级立即生效清 opt-in、非主人确认拒绝）；与 bus-adapter 真链（配对→注册→guide 观察通且帧剥离、超天花板拒绝、升级后 background 放行、撤销后派发拒绝）。
诚实边界：本地合同面模拟，未装 freefall、未连用户机、未接 gw 生产总线、未碰真凭证（配对码/设备密钥本地模拟生成不外发）、无真屏幕帧；真疗效须端侧自装+两席互验盲测安全闸后定版。price=null sellable=0 真数未翻 未部署；真装用户机/开放时点/收费档位掌舵人保留域。
入仓建议 executor/skill/freefall-pairing-package-evidence.md（主席亲推）。
