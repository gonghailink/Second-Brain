"""算力双轨计量样机 (batch14 第3线, 2026-12-20)

双轨定版口径:
- 自带Key轨: 用户自带 API Key, 平台只计量不收费; 钥匙存用户层不进总线,
  本系统只存指纹引用, 拒绝钥匙值入系统。
- 平台Token轨: 会员预付费 (先交电费再用电), 按用量扣余额;
  售价 = C x 1.5 / (1 - 费率), C=算力采购价(元/千token) 未询价前禁止先卖后算,
  故 C 必须显式传入且 >0, 无 C 拒绝开通平台轨计费。
- 两轨各有平台开关可关; 管理员直通不设会员门, 但计量照记。
- 幂等: usage_id 重复提交不重复扣费/计量。
本地样机, 未部署, 不接真钱/真Key。
"""
from dataclasses import dataclass, field

SECRET_MARKERS = ("sk-", "secret", "api_key", "apikey", "password", "token=")


def _reject_secret(value, field_name):
    if value and any(m in str(value).lower() for m in SECRET_MARKERS):
        raise ValueError(f"{field_name} 疑似钥匙值, 拒绝入系统 (只存指纹引用)")


@dataclass
class Account:
    user_id: str
    balance_yuan: float = 0.0          # 平台轨预付余额
    byo_key_fingerprint: str = ""      # 自带Key指纹引用, 非钥匙值
    is_admin: bool = False
    byo_tokens: int = 0
    platform_tokens: int = 0
    platform_spent_yuan: float = 0.0


@dataclass
class ComputeMeter:
    cost_c_yuan_per_1k: float = 0.0    # C, 未询价=0 时平台轨不可计费
    fee_rate: float = 0.0              # 支付费率 0<=f<1
    markup: float = 1.5
    byo_track_on: bool = True
    platform_track_on: bool = True
    accounts: dict = field(default_factory=dict)
    ledger: list = field(default_factory=list)   # 审计账: 每笔计量/扣费
    _seen_usage: set = field(default_factory=set)

    def price_per_1k(self):
        if self.cost_c_yuan_per_1k <= 0:
            raise ValueError("算力采购价 C 未询价, 禁止先卖后算")
        if not (0 <= self.fee_rate < 1):
            raise ValueError("费率须在 [0,1)")
        return self.cost_c_yuan_per_1k * self.markup / (1 - self.fee_rate)

    def open_account(self, user_id, byo_key_fingerprint="", is_admin=False):
        _reject_secret(byo_key_fingerprint, "byo_key_fingerprint")
        acct = Account(user_id=user_id, byo_key_fingerprint=byo_key_fingerprint,
                       is_admin=is_admin)
        self.accounts[user_id] = acct
        return acct

    def top_up(self, user_id, amount_yuan):
        if amount_yuan <= 0:
            raise ValueError("充值须为正数")
        acct = self.accounts[user_id]
        acct.balance_yuan = round(acct.balance_yuan + amount_yuan, 6)
        self.ledger.append({"type": "top_up", "user": user_id,
                            "amount_yuan": amount_yuan, "balance": acct.balance_yuan})
        return acct.balance_yuan

    def meter(self, user_id, track, tokens, usage_id):
        """track: 'byo' | 'platform'. 返回本笔记录 dict。"""
        if tokens <= 0:
            raise ValueError("用量须为正数")
        if usage_id in self._seen_usage:
            return {"type": "duplicate", "usage_id": usage_id, "charged_yuan": 0.0}
        acct = self.accounts[user_id]
        if track == "byo":
            if not self.byo_track_on:
                raise PermissionError("自带Key轨已被平台关闭")
            if not acct.byo_key_fingerprint and not acct.is_admin:
                raise PermissionError("未登记自带Key指纹, 不能走自带Key轨")
            acct.byo_tokens += tokens
            rec = {"type": "meter", "track": "byo", "user": user_id,
                   "tokens": tokens, "charged_yuan": 0.0, "usage_id": usage_id}
        elif track == "platform":
            if not self.platform_track_on:
                raise PermissionError("平台Token轨已被平台关闭")
            charge = round(tokens / 1000 * self.price_per_1k(), 6)
            if not acct.is_admin and acct.balance_yuan < charge:
                raise PermissionError(
                    f"预付余额不足: 需 {charge} 元, 余 {acct.balance_yuan} 元 (先交费后用电)")
            if not acct.is_admin:
                acct.balance_yuan = round(acct.balance_yuan - charge, 6)
            acct.platform_tokens += tokens
            acct.platform_spent_yuan = round(acct.platform_spent_yuan + charge, 6)
            rec = {"type": "meter", "track": "platform", "user": user_id,
                   "tokens": tokens, "charged_yuan": charge,
                   "balance": acct.balance_yuan, "usage_id": usage_id,
                   "admin_bypass": acct.is_admin}
        else:
            raise ValueError(f"未知轨道 {track}")
        self._seen_usage.add(usage_id)
        self.ledger.append(rec)
        return rec

    def summary(self, user_id):
        a = self.accounts[user_id]
        return {"user": user_id, "balance_yuan": a.balance_yuan,
                "byo_tokens": a.byo_tokens, "platform_tokens": a.platform_tokens,
                "platform_spent_yuan": a.platform_spent_yuan,
                "ledger_entries": len(self.ledger)}
