from notification import NotificationSkeleton
P={"id":"platform","circle":"platform"}; U={"id":"u1","circle":"user"}
U2={"id":"u2","circle":"user"}; A={"id":"admin","circle":"platform","admin":True}
s=NotificationSkeleton()
assert s.notify(P,"u1","milestone","骨架7件","k1",evidence="board-v4")["ok"]          # 平台通知
assert s.notify(P,"u1","verified","已验证","k2",evidence="x")["why"]=="silent_level_no_notify"  # 已验证静默
assert s.notify(P,"u1","heartbeat","心跳","k3",evidence="x")["ok"] is False           # 心跳不刷屏
assert s.notify(P,"u1","milestone","无证据","k4")["why"]=="evidence_required"         # 无实物不通知
assert s.notify(P,"u1","milestone","骨架7件","k1",evidence="board-v4")["why"]=="duplicate_suppressed"  # 去重
assert s.notify(U2,"u1","deviation","越权","k5",evidence="x")["why"]=="member_self_only"  # 成员只通知自己
assert s.set_pref(U,"blocker",False)["why"]=="critical_cannot_mute"                  # 卡点不可关
assert s.set_pref(U,"milestone",False)["ok"]
assert s.notify(P,"u1","milestone","被静音","k6",evidence="x")["why"]=="muted_by_pref"  # 偏好生效
r=s.notify(P,"u1","blocker","embedding阻","k7",channel="email",evidence="probe")
assert r["why"]=="external_reserved_pending_approval" and len(s.pending_external)==1   # 外部发送保留待批不直发
assert s.list_inbox(U2,"u1")["why"]=="not_owner"                                      # 他人不可读
assert s.list_inbox(A,"u1")["notes"]==[] and s.list_inbox(A,"u1")["unread"]==1        # 管理员只计数不读原文
assert s.ack(U,0)["unread"]==0                                                        # 已读
print("12/12 pass")
