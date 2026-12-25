# freefall 会员权限矩阵证据（2026-12-25 本地真样本）
承接掌舵人原话：用户AI只需接入总线，权限被会员系统分开；可根据会员等级控制这个功能。
实物：matrix.py（4档×9工具×4模式全枚举、设备数/并发封顶、权限圈、降档封顶保留desired、配置可调）、probe.py 可复跑、results.json。
实数：probe 27/27 ALL PASS；矩阵144格、放行108格；档位单调性成立；free无point、entry point@background、entry无drive、medium drive（须端侧opt-in另闸）；stop全档全模式可达。
与bus-adapter真代码交叉核对20代表格一致，唯一口径差明记：适配器暂无档位工具范围闸，free+point在适配器靠模式天花板拦（background超free天花板），矩阵另有工具范围闸双保险——接线时以矩阵为准补适配器工具范围。
权限圈：团队AI/他人AI须主人授权scope+未过期；管理员不能代开/撤销他人设备、自有设备同路drive通；降档立即封顶、设备与desired保留不删；改配置即改判定不写死。
安全：advanced+关确认仍支付永远问，档位买不断确认。
判定：过（本地真样本六标准全过，非定版）。
边界：只本地合同面，未接gw生产、未装freefall、未连用户机、未碰凭证、无真屏幕帧；档位数值（设备1/2/5/10、并发1/2/5/10）可配置暂定；price=null、sellable=0、真数未翻、未部署；收费/开放时点掌舵人保留域。入仓建议 executor/skill/freefall-membership-matrix-evidence.md。
