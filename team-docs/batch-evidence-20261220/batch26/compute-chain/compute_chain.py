"""算力串联样机 (batch26 第1线, 2026-12-20)

串联链: 请求 -> 开关闸 -> 双轨选路 -> 计量扣费 -> 审计链
- 开关闸: 自带Key轨/平台Token轨各有平台开关 (承 batch13 开关族口径),
  管理员超集直通不设会员门, 但计量照记。
- 选路: 默认自带Key优先 (只计量不收费), 该轨不可用 (关轨/未登记指纹)
  自动兜底平台Token轨 (预付费先交后用, 售价=Cx1.5/(1-费率),
  C 未询价拒绝计费, 禁止先卖后算); prefer='platform' 可反序。
- 两轨皆不可用: 拒绝且不扣费, 审计记 denied。
- 幂等: usage_id 重复提交返回 duplicate, 不重复计量/扣费/兜底。
- 钥匙只存指纹引用, 值拒绝入系统 (承 batch14 compute-meter)。
- 审计链: 每笔带 prev_hash 哈希链, 可验篡改。
本地样机, 未部署, 不接真钱/真Key。计量本体复用 batch14 ComputeMeter。
"""
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "batch14", "compute-meter"))
from compute_meter import ComputeMeter  # noqa: E402


class ComputeChain:
    def __init__(self, cost_c_yuan_per_1k=0.0, fee_rate=0.0):
        self.meter = ComputeMeter(cost_c_yuan_per_1k=cost_c_yuan_per_1k,
                                  fee_rate=fee_rate)
        self.audit = []
        self._seen = set()

    # 开关闸 (平台圈独握; 管理员直通由计量层 admin_bypass 落地)
    def set_track(self, track, on):
        if track == "byo":
            self.meter.byo_track_on = bool(on)
        elif track == "platform":
            self.meter.platform_track_on = bool(on)
        else:
            raise ValueError(f"未知轨道 {track}")
        self._log({"type": "switch", "track": track, "on": bool(on)})

    def open_account(self, user_id, byo_key_fingerprint="", is_admin=False):
        return self.meter.open_account(user_id, byo_key_fingerprint, is_admin)

    def top_up(self, user_id, amount_yuan):
        return self.meter.top_up(user_id, amount_yuan)

    def _log(self, rec):
        prev = self.audit[-1]["hash"] if self.audit else "GENESIS"
        body = json.dumps(rec, sort_keys=True, ensure_ascii=False)
        rec = dict(rec, prev_hash=prev,
                   hash=hashlib.sha256((prev + body).encode()).hexdigest())
        self.audit.append(rec)
        return rec

    def route(self, user_id, tokens, usage_id, prefer="byo"):
        """串联入口。返回 {track, charged_yuan, attempts, ...}。"""
        if prefer not in ("byo", "platform"):
            raise ValueError(f"未知偏好轨道 {prefer}")
        if usage_id in self._seen:
            return {"type": "duplicate", "usage_id": usage_id,
                    "charged_yuan": 0.0, "attempts": []}
        order = [prefer, "platform" if prefer == "byo" else "byo"]
        attempts = []
        for track in order:
            try:
                rec = self.meter.meter(user_id, track, tokens, usage_id)
            except (PermissionError, ValueError) as e:
                attempts.append({"track": track, "ok": False, "why": str(e)})
                continue
            attempts.append({"track": track, "ok": True})
            self._seen.add(usage_id)
            out = {"type": "routed", "track": track, "user": user_id,
                   "tokens": tokens, "usage_id": usage_id,
                   "charged_yuan": rec["charged_yuan"], "attempts": attempts}
            self._log(out)
            return out
        self._log({"type": "denied", "user": user_id, "tokens": tokens,
                   "usage_id": usage_id, "attempts": attempts})
        raise PermissionError(f"双轨皆不可用, 拒绝且不扣费: {attempts}")

    def verify_audit(self):
        prev = "GENESIS"
        for rec in self.audit:
            if rec["prev_hash"] != prev:
                return False
            body = json.dumps({k: v for k, v in rec.items()
                               if k not in ("prev_hash", "hash")},
                              sort_keys=True, ensure_ascii=False)
            if hashlib.sha256((prev + body).encode()).hexdigest() != rec["hash"]:
                return False
            prev = rec["hash"]
        return True

    def summary(self, user_id):
        s = self.meter.summary(user_id)
        s["audit_entries"] = len(self.audit)
        s["audit_ok"] = self.verify_audit()
        return s
