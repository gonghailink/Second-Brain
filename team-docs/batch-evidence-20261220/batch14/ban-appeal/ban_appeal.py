"""封号申诉串联样机: 巡查评分 -> 梯队处置 -> 申诉 -> 大脑初核 -> 团队终裁 -> 恢复/维持.
口径: 警告->限流/关高级开关->冻结(只读,数据保留)->封号; 严重违法直达冻结;
每级留痕可申诉, 误封可恢复; 终裁必须 human:*, AI 只初核; 一邮箱一账号防绕封.
本地样机未部署."""
import hashlib, json

LADDER = ["ok", "warn", "limit", "freeze", "ban"]
THRESHOLDS = [(90, "ban"), (70, "freeze"), (50, "limit"), (30, "warn")]

class BanAppeal:
    def __init__(self):
        self.accounts = {}   # account -> {level, history, email}
        self.appeals = {}    # appeal_id -> {...}
        self.audit = []
        self._seq = 0

    def _log(self, actor, action, account, detail=""):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0"*16
        body = f"{self._seq}|{actor}|{action}|{account}|{detail}|{prev}"
        h = hashlib.sha256(body.encode()).hexdigest()[:16]
        self.audit.append({"seq": self._seq, "actor": actor, "action": action,
                           "account": account, "detail": detail, "hash": h})
        return h

    def register(self, account, email):
        norm = email.strip().lower()
        local, _, dom = norm.partition("@")
        local = local.split("+")[0].replace(".", "")
        key = f"{local}@{dom}"
        for a, v in self.accounts.items():
            if v["email_key"] == key and a != account:
                raise ValueError("one_email_one_account")
        self.accounts.setdefault(account, {"level": "ok", "history": 0, "email_key": key})
        return self.accounts[account]

    def patrol(self, account, score, severe_illegal=False):
        """巡查评分 -> 梯队处置. 历史违规加权升级."""
        acct = self.accounts[account]
        eff = score + acct["history"] * 5
        level = "ok"
        for th, lv in THRESHOLDS:
            if eff >= th:
                level = lv; break
        if severe_illegal and LADDER.index(level) < LADDER.index("freeze"):
            level = "freeze"
        if LADDER.index(level) > LADDER.index(acct["level"]):
            acct["level"] = level
            acct["history"] += 1
            self._log("sentinel", "enforce", account, level)
        return acct["level"]

    def appeal(self, account, reason):
        if self.accounts[account]["level"] == "ok":
            raise ValueError("nothing_to_appeal")
        aid = f"AP{len(self.appeals)+1:04d}"
        self.appeals[aid] = {"account": account, "reason": reason,
                             "status": "pending_first_check", "first_check": None}
        self._log("user", "appeal", account, aid)
        return aid

    def first_check(self, aid, evidence_ok):
        """大脑初核: 查审计日志+证据, 只给建议不终裁."""
        ap = self.appeals[aid]
        if ap["status"] != "pending_first_check":
            raise ValueError("bad_status")
        trail = [e for e in self.audit if e["account"] == ap["account"]]
        ap["first_check"] = {"trail_len": len(trail),
                             "recommend": "restore" if evidence_ok else "uphold"}
        ap["status"] = "pending_final"
        self._log("brain", "first_check", ap["account"], ap["first_check"]["recommend"])
        return ap["first_check"]

    def final(self, aid, actor, decision):
        """团队终裁: 必须 human:*, AI 终裁拒绝."""
        if not actor.startswith("human:"):
            raise PermissionError("final_must_be_human")
        ap = self.appeals[aid]
        if ap["status"] != "pending_final":
            raise ValueError("bad_status")
        acct = self.accounts[ap["account"]]
        if decision == "restore":
            acct["level"] = "ok"
            ap["status"] = "restored"
        elif decision == "downgrade":
            i = LADDER.index(acct["level"])
            acct["level"] = LADDER[max(0, i-1)]
            ap["status"] = "downgraded"
        else:
            ap["status"] = "upheld"
        self._log(actor, "final", ap["account"], decision)
        return ap["status"]

    def verify_audit(self):
        prev = "0"*16
        for e in self.audit:
            body = f"{e['seq']}|{e['actor']}|{e['action']}|{e['account']}|{e['detail']}|{prev}"
            if hashlib.sha256(body.encode()).hexdigest()[:16] != e["hash"]:
                return False
            prev = e["hash"]
        return True
