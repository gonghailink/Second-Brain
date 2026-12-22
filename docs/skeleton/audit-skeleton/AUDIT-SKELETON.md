# 审计栏目骨架（横切件，非 SOCK-01..20 之一）
掌舵人 2026-12-22：先开发好全部骨架，最后用 UI 接起来；栏目内分功能文件。审计是横切栏目——各栏目骨架的 audit_log() 统一落这里，Sentinel 预审与双账证据从这里读。
## 接口
record(actor,action,target,decision,evidence_ref,detail,ts) / query(actor_role,actor,action,decision) / verify_chain() / export(actor_role)；UI 后贴只调接口不改核心。接口卡 9 键。
## 功能
append-only 哈希链（seq+prev_hash+hash，篡改可定位 broken_at_seq）；后果动作（deploy/payment/delete/credential/external_send/close_out）无 evidence_ref 拒绝记录——无证据不算发生，防虚报；判定词 allow/require/deny（借 agentgateway 器官思想，不抄代码）；无 update/delete 路径，保留期删除属保留域须掌舵人批。
## 权限
admin/team/sentinel 读全量；member 只读自己；public 与第三方 AI 永不读审计轨；export 仅 admin/team/sentinel。管理员超集同路，无后门改账。
## 实测
test_audit.py 全过（见交付回执）。本地骨架未接总线事件源/UI/部署，插座生产接通仍 0/20、已部署 0、可开卖 0 不变；未入 Skill（接近完美才定版）、未入脑（embedding 阻）。
