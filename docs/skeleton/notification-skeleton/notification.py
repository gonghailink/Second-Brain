"""通知栏目骨架 SOCK-20 (插座表: event+sentinel alert, 成员, 半枝信即门铃2分钟轮询).
接口/功能/权限齐, UI最后统一贴只调接口. 只报里程碑/偏差/卡点/保留域, 已验证静默.
外部发送(邮件/短信/推送)保留域: 骨架只生成待批件, 不直发.
"""
LEVELS = {"milestone","deviation","blocker","reserved"}  # 可通知四类
SILENT = {"verified","heartbeat","routine"}              # 已验证/心跳/例行静默不通知
CHANNELS = {"in_app","letter"}                           # 骨架内通道; external保留域待批

class NotificationSkeleton:
    def __init__(self):
        self.prefs = {}    # user -> {level: bool} 偏好服务端记忆; blocker/reserved不可关
        self.inbox = {}    # user -> [note]
        self.seen = set()  # (user, dedupe_key) 防重复刷屏
        self.pending_external = []  # 外部发送待人批
        self.audit = []
    def set_pref(self, actor, level, on):
        if level not in LEVELS: return self._deny(actor,"bad_level")
        if level in ("blocker","reserved") and not on:
            return self._deny(actor,"critical_cannot_mute")
        self.prefs.setdefault(actor["id"],{})[level]=bool(on)
        self.audit.append(("set_pref",actor["id"],level,bool(on)))
        return {"ok":True,"level":level,"on":bool(on)}
    def notify(self, actor, to_user, level, title, dedupe_key, channel="in_app", evidence=None):
        # 权限: 平台圈可广播/系统事件; 成员只能通知自己; 管理员超集同路不读他人原文
        if level in SILENT: return self._deny(actor,"silent_level_no_notify")
        if level not in LEVELS: return self._deny(actor,"bad_level")
        if not title or not dedupe_key: return self._deny(actor,"title_and_dedupe_required")
        if not evidence: return self._deny(actor,"evidence_required")  # 无实物不通知, 防虚报
        if actor.get("circle")!="platform" and actor["id"]!=to_user:
            return self._deny(actor,"member_self_only")
        if channel not in CHANNELS:
            # 外部通道保留域: 只登记待批, 不直发
            self.pending_external.append({"to":to_user,"level":level,"title":title,"channel":channel})
            self.audit.append(("external_pending",actor["id"],to_user,channel))
            return {"ok":False,"why":"external_reserved_pending_approval","pending":len(self.pending_external)}
        if (to_user,dedupe_key) in self.seen: return self._deny(actor,"duplicate_suppressed")
        if self.prefs.get(to_user,{}).get(level) is False:
            return self._deny(actor,"muted_by_pref")
        self.seen.add((to_user,dedupe_key))
        note={"level":level,"title":title,"channel":channel,"evidence":evidence,"read":False}
        self.inbox.setdefault(to_user,[]).append(note)
        self.audit.append(("notify",actor["id"],to_user,level))
        return {"ok":True,"to":to_user,"level":level,"unread":self.unread(to_user)}
    def list_inbox(self, actor, user=None):
        user = user or actor["id"]
        if user!=actor["id"] and not actor.get("admin"): return self._deny(actor,"not_owner")
        if user!=actor["id"] and actor.get("admin"):
            # 管理员超集同路, 但不读他人通知原文, 只给计数
            return {"ok":True,"user":user,"unread":self.unread(user),"notes":[]}
        return {"ok":True,"user":user,"unread":self.unread(user),
                "notes":list(self.inbox.get(user,[]))}
    def ack(self, actor, index):
        notes=self.inbox.get(actor["id"],[])
        if not (0<=index<len(notes)): return self._deny(actor,"bad_index")
        notes[index]["read"]=True
        self.audit.append(("ack",actor["id"],index))
        return {"ok":True,"unread":self.unread(actor["id"])}
    def unread(self, user):
        return sum(1 for n in self.inbox.get(user,[]) if not n["read"])
    def audit_log(self): return list(self.audit)
    def _deny(self, actor, why):
        self.audit.append(("deny",actor.get("id"),why)); return {"ok":False,"why":why}
