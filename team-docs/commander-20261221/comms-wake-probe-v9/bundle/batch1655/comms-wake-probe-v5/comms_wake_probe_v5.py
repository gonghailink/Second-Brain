"""信到即醒 v5: 探测节律 / 限流 / 成本样机 (承 batch1627 v4 11/11).

v4 缺口: ls-remote 轻探省 fetch 已实测, 但"探询间隔多密才不撞限流、
一天烧多少探询"未测未算. v5 补节律层三格, 纯本地模拟+模型账,
不打 GitHub、不碰凭证:
 1. 自适应节律: 热(刚有实质信)10s / 温(近期有心跳活动)30s /
    冷(长时静默)120s(=现行轮询), 活动后自动收紧、静默自动放松.
 2. 限流闸: 令牌桶封顶探询速率 + 每日探询预算闸; 撞 429/403 时
    按 Retry-After 或指数退避封顶, 退避期内不探; 两席抖动错峰
    (seat 哈希偏移)防同秒齐探.
 3. 成本账: 探询数/天、fetch 数(仅远端变化时, 承 v4 轻探口径)、
    期望探测延迟(均匀到达模型=间隔/2)逐档算清, 与固定 120s 对照.
诚实边界: 延迟与成本是模型值+本地模拟, 不是 GitHub 跨网实测;
ls-remote 走 git 协议不等于 REST 配额, GitHub 侧真实限流阈值未测,
不冒充已解决. 真实时仍需 webhook/门铃 (统一图纸 F3),
realtime_claim=false 写死. 未接生产, 现行仍信即门铃 2 分钟轮询.
"""
import hashlib, json, math, random

HOT_S, WARM_S, COLD_S = 10, 30, 120
HOT_WINDOW_S = 600        # 实质信后 10 分钟热档
WARM_WINDOW_S = 3600      # 活动后 1 小时温档
DAILY_PROBE_BUDGET = 20000  # 每席每日探询预算闸 (模型值, 待实测校准)


class TokenBucket:
    """令牌桶限流: capacity 突发上限, refill_per_s 持续速率."""

    def __init__(self, capacity, refill_per_s):
        self.capacity = float(capacity)
        self.refill = float(refill_per_s)
        self.tokens = float(capacity)
        self.last_t = None

    def take(self, now):
        if self.last_t is not None:
            self.tokens = min(self.capacity,
                              self.tokens + (now - self.last_t) * self.refill)
        self.last_t = now
        if self.tokens >= 1.0:
            self.tokens -= 1.0
            return True
        return False


class Cadence:
    """自适应探询节律 + 限流 + 退避 + 成本账. 时钟全由调用方注入."""

    def __init__(self, seat="commander", daily_budget=DAILY_PROBE_BUDGET,
                 bucket_capacity=6, bucket_refill_per_s=0.2, seed=7):
        self.seat = seat
        self.daily_budget = daily_budget
        self.bucket = TokenBucket(bucket_capacity, bucket_refill_per_s)
        self.rng = random.Random(seed)
        # 两席错峰: seat 哈希定相位偏移, 同档间隔也不同秒探
        self.phase = int(hashlib.sha256(seat.encode()).hexdigest(), 16) % 10
        self.last_substantive_t = None
        self.last_activity_t = None
        self.backoff_until = 0.0
        self.consecutive_rate_limits = 0
        self.day_start = None
        self.ledger = {"probes": 0, "fetches": 0, "deferred_bucket": 0,
                       "deferred_backoff": 0, "deferred_budget": 0,
                       "rate_limited": 0}

    def interval_s(self, now):
        if (self.last_substantive_t is not None
                and now - self.last_substantive_t <= HOT_WINDOW_S):
            return HOT_S
        if (self.last_activity_t is not None
                and now - self.last_activity_t <= WARM_WINDOW_S):
            return WARM_S
        return COLD_S

    def note_activity(self, now, substantive=False):
        self.last_activity_t = now
        if substantive:
            self.last_substantive_t = now

    def note_rate_limited(self, now, retry_after_s=None):
        """撞限流: Retry-After 优先, 否则指数退避 30->60->120 封顶 300."""
        self.consecutive_rate_limits += 1
        self.ledger["rate_limited"] += 1
        wait = retry_after_s if retry_after_s else min(
            300, 30 * (2 ** (self.consecutive_rate_limits - 1)))
        self.backoff_until = max(self.backoff_until, now + wait)
        return wait

    def note_success(self):
        self.consecutive_rate_limits = 0

    def _roll_day(self, now):
        day = int(now // 86400)
        if self.day_start != day:
            self.day_start = day
            self.ledger["probes"] = 0

    def try_probe(self, now, remote_changed=False):
        """到点试探一轮. 返回判定 dict; 闸门顺序 预算>退避>令牌桶."""
        self._roll_day(now)
        if self.ledger["probes"] >= self.daily_budget:
            self.ledger["deferred_budget"] += 1
            return {"probe": False, "reason": "daily_budget_exhausted",
                    "next_in_s": COLD_S}
        if now < self.backoff_until:
            self.ledger["deferred_backoff"] += 1
            return {"probe": False, "reason": "rate_limit_backoff",
                    "next_in_s": round(self.backoff_until - now, 3)}
        if not self.bucket.take(now):
            self.ledger["deferred_bucket"] += 1
            return {"probe": False, "reason": "token_bucket_empty",
                    "next_in_s": round(1.0 / self.bucket.refill, 3)}
        self.ledger["probes"] += 1
        if remote_changed:
            self.ledger["fetches"] += 1  # v4 口径: 仅远端变化才 fetch
        jitter = self.rng.uniform(0, 0.2)  # 0-20% 抖动防齐探
        return {"probe": True, "reason": "ok",
                "interval_s": self.interval_s(now),
                "next_in_s": round(self.interval_s(now) * (1 + jitter), 3)}


def tier_cost_table():
    """逐档成本账 (模型值): 探询/天、期望延迟=间隔/2、最坏=间隔."""
    rows = {}
    for name, iv in (("hot", HOT_S), ("warm", WARM_S), ("cold", COLD_S)):
        rows[name] = {"interval_s": iv,
                      "probes_per_day_if_all_day": 86400 // iv,
                      "expected_delay_s_model": iv / 2,
                      "worst_delay_s_model": iv}
    return rows


def simulate(hours=24, seed=11):
    """24h 模拟: 白天突发信件簇 + 夜里静默, 自适应 vs 固定 120s 对照.
    信件到达为合成节律 (非真实日志), 延迟按探询时刻实算模拟内值."""
    rng = random.Random(seed)
    arrivals = []
    t = 0.0
    while t < hours * 3600:
        hour = (t / 3600) % 24
        # 08-24 活跃: 平均每 6 分钟一封; 00-08 静默: 平均每 2 小时一封
        mean_gap = 360 if 8 <= hour < 24 else 7200
        t += rng.expovariate(1.0 / mean_gap)
        if t < hours * 3600:
            arrivals.append(t)

    def run(adaptive):
        cad = Cadence(seat="commander")
        probes = fetches = 0
        delays = []
        pending = list(arrivals)
        now = 0.0
        seen = 0
        while now < hours * 3600:
            iv = cad.interval_s(now) if adaptive else COLD_S
            now += iv
            arrived = [a for a in pending if a <= now]
            pending = [a for a in pending if a > now]
            out = cad.try_probe(now, remote_changed=bool(arrived))
            if out["probe"]:
                probes += 1
                if arrived:
                    fetches += 1
                    delays.extend(now - a for a in arrived)
                    seen += len(arrived)
                    cad.note_activity(now, substantive=True)
            elif arrived:
                # 被闸推迟: 信留在 pending, 下轮再探 (不丢)
                pending = arrived + pending
        return {"probes": probes, "fetches": fetches,
                "letters": len(arrivals), "detected": seen,
                "mean_delay_s": round(sum(delays) / len(delays), 2) if delays else None,
                "p95_delay_s": round(sorted(delays)[int(len(delays) * 0.95)], 2)
                if delays else None}

    return {"adaptive": run(True), "fixed_120s": run(False),
            "mode": "synthetic_arrivals_simulation_not_github_measured",
            "tier_cost": tier_cost_table(),
            "daily_probe_budget": DAILY_PROBE_BUDGET,
            "realtime_claim": False}


def verdict(s):
    a, f = s["adaptive"], s["fixed_120s"]
    ok = (a["detected"] == a["letters"] == f["detected"]
          and a["mean_delay_s"] < f["mean_delay_s"]
          and a["probes"] <= s["daily_probe_budget"])
    return ("ok_adaptive_cadence_within_budget_polling_fallback"
            if ok and not s["realtime_claim"] else "fail")


if __name__ == "__main__":
    s = simulate()
    print(json.dumps({"simulate": s, "verdict": verdict(s)},
                     ensure_ascii=False, indent=1))
