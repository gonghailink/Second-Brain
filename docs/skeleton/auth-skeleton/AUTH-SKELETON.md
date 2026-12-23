# auth栏目骨架 SOCK-01 鉴权/会话
掌舵人 2026-12-22 全部骨架先行、栏目逐个闭环保存、最后统一UI。真数骨架16件（本件第16件口径）。
既有 cockpit auth 入仓 ad8cc76c test7/7 未部署为半枝实物；本件为栏目骨架层接口/功能/权限三齐，不冒充部署。

## 接口
register(email,password,role) / login(email,password,via=oauth) / verify_session(token) /
logout(token) / issue_token(session,scopes) / revoke_token(session,token) /
authorize(credential,scope) / grant_role(actor,email,role) / freeze(actor,email) / audit_log()
UI后贴只调接口不改核心。

## 功能
一邮箱一账号，别名变体归一（plus别名折叠、gmail点号/googlemail归一）防绕封；
双鉴权：OAuth对外主线、token开发者/备线自生成公共层；
会话过期、登出失效、冻结账号（数据保留）登录与会话双拦；
密码与令牌只存哈希不存明文；全程审计留痕。

## 权限
只读scope先行，公共层令牌只发 read/write_own；
管理面永不公开：manage/admin/credentials/gw 永不进公共令牌、普通用户会话亦拒；
admin/team 不可自助注册，只能管理员授予；
管理员超集同路：公共功能全通再叠管理面，无会员门、无后门简化版；
第三方AI/厂商永不触达 gw 总线与凭证 scope。

## 实测
test_auth_skeleton.py 20/20 过（一邮箱一账号别名、弱口令、自助admin拒、坏登录、
会话、只读令牌、管理scope永不公开、吊销、管理员超集、授予、冻结、登出）。
本地骨架未接总线/UI/真实OAuth/部署，插座生产接通仍0/20、已部署0、可开卖0不变；
未入Skill（接近完美才定版）、未入脑（embedding阻），待主席入仓对版。
