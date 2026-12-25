# freefall 融合判定（2026-12-25 主席亲查）
源：github.com/walidboulanouar/freefall，MIT，v0.3.0，macOS14+正式/Win Linux预览，语音+屏幕agent，任意模型。
器官：MCP stdio/HTTP127.0.0.1 bearer，工具 observe/run_task/task_status/tasks/act/decide/point/stop/set_mode；四模式 dry-run/background/drive/guide；安全闸不可逆先问、登录签名支付永远问、Esc双击停、密码不读、typed不落日志、无遥测、MCP本地。
判定：可变网关总线集成模块，但形态是用户端侧手脚器官，不是母体云端托管。gw只发任务/收状态，freefall装用户自己电脑本地执行，屏幕帧默认不出用户层或只去用户选模型；公共用户AI与团队AI经gw授权调用同一MCP面，权限圈+会员开关+不可逆确认。禁止把用户屏幕/凭证汇入总线，禁止团队远程无授权控制用户电脑。
融合路线：先试行dry-run/guide只读观察，再background，最后drive；与万物脑接口/机器人马上反应同层，MCP+API双协议socket接入。

## 施工图（2026-12-25 13:23）
1 本地试行格：拉源码只读审MCP面/安全闸/模式，dry-run真跑，不装用户机不碰凭证。
2 总线适配器：gw侧freefall工具注册表+任务派发/状态回收/停止，权限圈+会员开关，屏幕帧不入总线。
3 端侧安装包：用户自装freefall+配对码连gw，默认guide/dry-run，background/drive逐级授权。
4 两席互验：六弟盲测安全闸与不可逆确认，疗效实数定版。
5 公共开放：驾驶舱开关+个人中心配对管理，管理员超集同路亲用。
保留域：真装用户机/开放时点/收费档位掌舵人定。
