"""信到即醒 v6: 自适应节律 (v5) 接 fetch 触发段 (v4) 整合样机.

承 batch1655 v5 (节律/限流/成本 9/9) + batch1627 v4 (fetch 触发段
11/11). 前两版各通一段: v4 有触发判定无节律 (探多密/撞限流/一天
烧多少没接), v5 有节律账无真实触发 (纯模拟). v6 把两件现成器官
原样 import 拼成一条链, 不复制代码防漂移:

  到点 -> v5 Cadence.try_probe 闸门 (预算>退避>令牌桶)
       -> 放行才 v4 FetchTrigger.poll_once (ls-remote 轻探->fetch
          ->diff 分流), 被闸推迟时一根 git 命令都不打
       -> 事件回喂节律: 实质信/同号覆盖 -> 热档 10s, 心跳/死信
          -> 温档 30s, 无活动 -> 冷档 120s (现行轮询)
       -> wake_after_pull 经 pull_if_clean 落盘才交付唤醒; 脏树
          扣住 pending, 下轮远端未变也重试 pull, 不丢不强拉
       -> 探测失败退避取 max(节律间隔, v4 指数退避); 429 信号由
          传输层经 note_rate_limited 注入 v5 退避闸
       -> fetch 账对平: v4 stats.fetch 增量记入 v5 成本账
       -> 节律状态 (活动时刻/退避/账本) 落盘, 重启不冷启动、
          不重复唤醒 (v4 seen 状态档同理)

诚实边界: 本地 bare 仓模拟远端 + 虚拟时钟调度, 延迟是调度模型值
+ 同机 git 实跑, 不是 GitHub 跨网数; GitHub 真实限流阈值仍未测,
每日预算 20,000 是 v5 占位模型值. 真实时仍需 webhook/门铃推送
(统一图纸 F3), realtime_claim=false 写死. 未接生产, 现行仍信即
门铃 2 分钟轮询; 接法 F3 双路 (webhook 主、本链后备).
"""
import importlib.util
import json
import os
import tempfile

_HERE = os.path.dirname(os.path.abspath(__file__))
_MAINT = os.path.dirname(os.path.dirname(_HERE))


def _load(name, relpath):
    path = os.path.join(_MAINT, relpath)
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


v4 = _load("comms_wake_probe_v4",
           "batch1627/comms-wake-probe-v4/comms_wake_probe_v4.py")
v5 = _load("comms_wake_probe_v5",
           "batch1655/comms-wake-probe-v5/comms_wake_probe_v5.py")

COLD_S = v5.COLD_S
T0 = 86400 * 20000  # 虚拟时钟起点 (整日对齐, 预算日切不干扰)


class IntegratedWakeProbe:
    """v5 节律闸门 + v4 触发段 + pull 交付, 一条链."""

    def __init__(self, repo, seat="commander", state_path=None,
                 cadence_state_path=None, adaptive=True,
                 daily_budget=v5.DAILY_PROBE_BUDGET, seed=7):
        self.trigger = v4.FetchTrigger(repo, state_path=state_path)
        self.cadence = v5.Cadence(seat=seat, daily_budget=daily_budget,
                                  seed=seed)
        self.adaptive = adaptive
        self.cadence_state_path = cadence_state_path
        self.pending_wakes = []
        self.stats = {"steps": 0, "deferred": 0, "delivered": 0}
        self._load_cadence()

    @property
    def initial_delay_s(self):
        """两席错峰相位 (v5 seat 哈希), 首探不齐秒."""
        return self.cadence.phase if self.adaptive else 0

    def _load_cadence(self):
        if not (self.cadence_state_path
                and os.path.exists(self.cadence_state_path)):
            return
        with open(self.cadence_state_path) as f:
            s = json.load(f)
        self.cadence.last_substantive_t = s.get("last_substantive_t")
        self.cadence.last_activity_t = s.get("last_activity_t")
        self.cadence.backoff_until = s.get("backoff_until", 0.0)
        self.cadence.consecutive_rate_limits = s.get(
            "consecutive_rate_limits", 0)
        self.cadence.day_start = s.get("day_start")
        self.cadence.ledger.update(s.get("ledger", {}))
        self.pending_wakes = [tuple(w) for w in s.get("pending_wakes", [])]

    def _save_cadence(self):
        if not self.cadence_state_path:
            return
        tmp = self.cadence_state_path + ".tmp"
        with open(tmp, "w") as f:
            json.dump({
                "last_substantive_t": self.cadence.last_substantive_t,
                "last_activity_t": self.cadence.last_activity_t,
                "backoff_until": self.cadence.backoff_until,
                "consecutive_rate_limits":
                    self.cadence.consecutive_rate_limits,
                "day_start": self.cadence.day_start,
                "ledger": self.cadence.ledger,
                "pending_wakes": self.pending_wakes}, f)
        os.rename(tmp, self.cadence_state_path)

    def note_rate_limited(self, now, retry_after_s=None):
        """传输层撞 429/403 时注入 v5 退避闸 (v4 失败退避另算)."""
        wait = self.cadence.note_rate_limited(now, retry_after_s)
        self._save_cadence()
        return wait

    def _next_interval(self, now, failure_backoff_s=0):
        if self.adaptive:
            base = self.cadence.interval_s(now)
            jitter = self.cadence.rng.uniform(0, 0.2)
            nxt = base * (1 + jitter)
        else:
            nxt = float(COLD_S)
        return round(max(nxt, failure_backoff_s), 3)

    def step(self, now, baseline=False):
        """到点走一轮: 闸门 -> 触发 -> 回喂节律 -> pull 交付."""
        self.stats["steps"] += 1
        gate = self.cadence.try_probe(now)
        if not gate["probe"]:
            self.stats["deferred"] += 1
            self._save_cadence()
            return {"status": "deferred", "reason": gate["reason"],
                    "next_in_s": gate["next_in_s"], "events": [],
                    "delivered_wakes": [],
                    "pending_wakes": list(self.pending_wakes)}
        fetch_before = self.trigger.stats["fetch"]
        out = self.trigger.poll_once(baseline=baseline)
        self.cadence.ledger["fetches"] += (
            self.trigger.stats["fetch"] - fetch_before)
        events = out.get("events", [])
        if not baseline:
            kinds = {k for k, _lid in events}
            if kinds & {"wake", "overwrite_alert"}:
                self.cadence.note_activity(now, substantive=True)
            elif kinds & {"heartbeat", "dead_letter"}:
                self.cadence.note_activity(now)
            if out["status"] == "new_commit":
                self.cadence.note_success()
        for wake in out.get("wake_after_pull", []):
            if wake not in self.pending_wakes:
                self.pending_wakes.append(wake)
        delivered, pull = [], None
        if self.pending_wakes or out.get("pull_recommended"):
            pull = self.trigger.pull_if_clean()
            if pull["pulled"]:
                delivered = list(self.pending_wakes)
                self.pending_wakes = []
                self.stats["delivered"] += len(delivered)
        failure_backoff = out.get("backoff_s", 0) if out["status"] in (
            "probe_failed", "fetch_failed") else 0
        self._save_cadence()
        return {"status": out["status"], "events": events,
                "wake_after_pull": out.get("wake_after_pull", []),
                "delivered_wakes": delivered,
                "pending_wakes": list(self.pending_wakes),
                "pull": pull, "alert": out.get("alert", False),
                "consecutive_failures": out.get("consecutive_failures", 0),
                "interval_s": (self.cadence.interval_s(now)
                               if self.adaptive else COLD_S),
                "next_in_s": self._next_interval(now, failure_backoff),
                "ledger": dict(self.cadence.ledger)}


def simulate_integrated(duration_s=3600,
                        arrivals=((300, "wake"), (900, "wake"),
                                  (2700, "heartbeat"), (3300, "wake"))):
    """虚拟时钟 1h: 脚本到达推真信进本地 bare 仓, 自适应 vs 固定
    120s 同脚本对照. 延迟=虚拟调度延迟 (到达->交付步), 探询/fetch
    是真 git 命令计数. 不是 GitHub 跨网数."""
    def run(adaptive):
        with tempfile.TemporaryDirectory() as td:
            _bare, peer, watcher = v4._init_world(td)
            probe = IntegratedWakeProbe(
                watcher, adaptive=adaptive,
                state_path=os.path.join(td, "trigger-state.json"),
                cadence_state_path=os.path.join(td, "cadence-state.json"))
            probe.step(T0, baseline=True)
            ls0 = probe.trigger.stats["ls_remote"]
            fetch0 = probe.trigger.stats["fetch"]
            script = []
            for i, (at, kind) in enumerate(arrivals):
                lid = f"LIUDI20261221{i:04d}"
                script.append((at, kind, lid))
            pushed, delays, heartbeats = {}, [], 0
            now = T0 + probe.initial_delay_s
            while now <= T0 + duration_s:
                for at, kind, lid in script:
                    if lid not in pushed and T0 + at <= now:
                        if kind == "heartbeat":
                            v4._peer_push(peer, lid, title="【心跳】probe",
                                          switch="")
                        else:
                            v4._peer_push(peer, lid)
                        pushed[lid] = T0 + at
                out = probe.step(now)
                for _kind, lid in out["delivered_wakes"]:
                    delays.append(now - pushed[lid])
                heartbeats += sum(1 for k, _l in out["events"]
                                  if k == "heartbeat")
                now += out["next_in_s"]
            return {"probes_ls_remote":
                        probe.trigger.stats["ls_remote"] - ls0,
                    "fetches": probe.trigger.stats["fetch"] - fetch0,
                    "wakes_delivered": len(delays),
                    "heartbeats_seen": heartbeats,
                    "mean_delay_s": round(sum(delays) / len(delays), 2)
                    if delays else None,
                    "max_delay_s": round(max(delays), 2) if delays else None,
                    "deferred": probe.stats["deferred"]}
    return {"adaptive": run(True), "fixed_120s": run(False),
            "duration_s": duration_s, "arrivals": len(arrivals),
            "mode": "local_bare_remote_virtual_clock_not_github_measured",
            "realtime_claim": False}


def verdict(s):
    a, f = s["adaptive"], s["fixed_120s"]
    ok = (a["wakes_delivered"] == f["wakes_delivered"] == 3
          and a["heartbeats_seen"] == f["heartbeats_seen"] == 1
          and a["fetches"] == f["fetches"]
          and a["probes_ls_remote"] > f["probes_ls_remote"]
          and a["mean_delay_s"] < f["mean_delay_s"])
    return ("ok_adaptive_cadence_on_fetch_trigger_polling_fallback"
            if ok and not s["realtime_claim"] else "fail")


if __name__ == "__main__":
    s = simulate_integrated()
    print(json.dumps({"simulate": s, "verdict": verdict(s)},
                     ensure_ascii=False, indent=1))
