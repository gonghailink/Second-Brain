# rae 融化试跑证据（2026-12-22，James 08:05 令试跑、08:08 定 gw 英伟达模型、08:11 问融入意义引擎）

## 实测链（爬虫探路 + gw 模型写客户端 = 融化样机）
1. rae 本体：reverse-api-engineer v0.18.0 装本地隔离 venv，agent --dry-run 预检过（prompt/url/node/npx ok，sdk:claude warn 无 ANTHROPIC_API_KEY）。
2. gw 总线模型表实测 2 个英伟达模型：nvidia/nemotron-3-ultra-550b-a55b 对话 404 Function not found（降级同类，待指挥官探活）；nvidia/nemotron-3.5-super-vl-120b-a12b 对话 200 回 GW_NVIDIA_OK。
3. 浏览器抓包路受阻：playwright chromium 下载服务器两次断连，wget 续传拿到 chrome-linux64.zip 218,035,902B 解包可启动，但 VM 出口代理拒绝浏览器隧道（ERR_TUNNEL_CONNECTION_FAILED，带代理账号仍拒）。HAR 抓包未成，不冒充。
4. 爬虫探路路（本次跑通）：curl 抓 https://hn.algolia.com/?q=ai 页面 2,383B → JS 包 main-6e634771f729331a3c3c.js 2,608,202B → 包内发现接口 //hn.algolia.com/api/v1/search、search_by_date、items/、users/。
5. engineer 步：gw nemotron-3.5-super-vl 读发现清单写 hn_client.py 754B；实跑 search 'ai' 返回真故事 5 条（4229 分起）。客户端文件 ~/workspace/rae-trial/hn_client.py，脚本 capture.py/engineer.py/gw_model_test.py。

## 判断
- 融化不代替：官方 API > rae 逆向接口 > 爬虫兜底，意义引擎选路；爬虫降探路+兜底。
- rae 原生 SDK 不直连 gw；融合走自有 engineer 步调 gw 模型，器官自有。
- 未建成：HAR 抓包路（浏览器出口）、目录卡登记、三源三角锁核验、采集源注册均未做；待指挥官验收/裁融合施工序。
