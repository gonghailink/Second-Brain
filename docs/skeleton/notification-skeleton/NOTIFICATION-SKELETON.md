# 通知栏目骨架 SOCK-20
掌舵人 2026-12-22 栏目骨架逐个闭环, 全部骨架齐最后统一UI. 插座表 SOCK-20 event+sentinel alert 成员半枝(信即门铃2分钟轮询).
## 接口
notify(actor,to_user,level,title,dedupe_key,channel,evidence) / set_pref / list_inbox / ack / audit_log; UI后贴只调接口.
## 功能
只报里程碑/偏差/卡点/保留域四类; 已验证/心跳/例行静默; 无证据不通知防虚报; dedupe_key去重防刷屏; 偏好服务端记忆.
## 权限
平台圈广播/系统事件; 成员只通知自己/读自己; 管理员超集同路只计数不读他人原文; blocker/reserved不可静音;
外部发送(邮件/短信/推送)保留域只登记待批不直发.
## 实测
test_notification.py 12/12 过. 本地骨架未接总线事件源/UI/部署, 插座生产接通仍0/20, 已部署0可开卖0.
