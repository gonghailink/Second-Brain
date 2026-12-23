"""信到即醒 v8: 冷档 60s 候选接整合链样机.

承 batch1687 v7 (冷档加密权衡 13/13: 统一冷档 60s 为拐点,
mixed 第一封平均 52.34->28.17s、探询 +4.5%, production_decision
=false) + batch1663 v6 (v5 节律闸门 + v4 fetch 触发段整合 10/10).
v7 只算了模型账, 冷档 60 没有真正接进整合链: v5 Cadence 的冷档
是写死的全局 COLD_S=120, v6 整合链照单全收. v8 补这一格:

 1. ParameterizedCadence: 子类化 v5 Cadence, 冷档成构造参数
    (只许 v7 候选档位), 热 10s/温 30s/窗口/令牌桶/预算/退避
    口径全承 v5 不改; 预算闸推迟的 next_in_s 同步改冷档口径
    (v5 写死 120, 冷 60 下照 120 等等于白加密).
 2. IntegratedWakeProbeV8: 子类化 v6 整合链, 只换节律器官,
    闸门->ls-remote->fetch->分流->回喂->pull 交付全承 v6;
    节律状态档带 cold_s, 重启冷档不回退 120, 状态档冷档与
    构造参数冲突时明标 cold_s_mismatch 不静默改档.
 3. 三路汇合对照 (20 种子, v7 合成到达 + v8 真节律步进含
    相位抖动): 自适应冷 120 (v6 现行) / 自适应冷 60 (v8 候选)
    / 固定 120, 看冷 60 第一封压多少、探询多烧多少、fetch
    是否仍近相等. 单脚本相位巧合重不下结论 (首跑实证).

诚实边界: 调度模拟延迟是模型值 (含相位抖动), git 链交付/
闸门由整合测试在本地 bare 仓实证, 均不是 GitHub 跨网数; 冷 60 是 v7 模型内推荐候选,
production_decision=false 写死, 上生产前须真实限流实测校准.
真实时仍需 webhook/门铃推送 (统一图纸 F3), 冷 60 第一封最坏
仍约 60-72s (含抖动), 离图纸送达 <10s 差一档,
realtime_claim=false 写死. 未接生产, 现行仍信即门铃 2 分钟
轮询; 接法 F3 双路 (webhook 主、本链后备).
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


v6 = _load("comms_wake_probe_v6",
           "batch1663/comms-wake-probe-v6/comms_wake_probe_v6.py")
v7 = _load("comms_wake_probe_v7",
           "batch1687/comms-wake-probe-v7/comms_wake_probe_v7.py")
v5 = v6.v5
v4 = v6.v4

COLD_CANDIDATE_S = 60          # v7 汇合推荐拐点 (模型内, 非生产定档)
COLD_BASELINE_S = v7.COLD_BASELINE_S
T0 = v6.T0


class ParameterizedCadence(v5.Cadence):
    """v5 节律器官, 冷档参数化. 热/温/窗口/闸门口径全承 v5."""

    def __init__(self, cold_s=COLD_CANDIDATE_S, **kw):
        if cold_s not in v7.COLD_CANDIDATES_S:
            raise ValueError(
                f"cold_s={cold_s} 不在 v7 候选档位 {v7.COLD_CANDIDATES_S}")
        super().__init__(**kw)
        self.cold_s = cold_s

    def interval_s(self, now):
        if (self.last_substantive_t is not None
                and now - self.last_substantive_t <= v5.HOT_WINDOW_S):
            return v5.HOT_S
        if (self.last_activity_t is not None
                and now - self.last_activity_t <= v5.WARM_WINDOW_S):
            return v5.WARM_S
        return self.cold_s

    def try_probe(self, now, remote_changed=False):
        out = super().try_probe(now, remote_changed=remote_changed)
        if out["reason"] == "daily_budget_exhausted":
            # v5 写死 next_in_s=120; 冷档加密后预算推迟也按冷档等,
            # 否则预算一撞就退回 120 节律, 加密白做.
            out = dict(out, next_in_s=self.cold_s)
        return out


class IntegratedWakeProbeV8(v6.IntegratedWakeProbe):
    """v6 整合链 + 冷档参数化节律. 其余器官全承 v6/v4/v5."""

    def __init__(self, repo, cold_s=COLD_CANDIDATE_S, seat="commander",
                 daily_budget=v5.DAILY_PROBE_BUDGET, seed=7, **kw):
        self.cold_s = cold_s
        self.cold_s_mismatch = None
        super().__init__(repo, seat=seat, daily_budget=daily_budget,
                         seed=seed, **kw)
        # 换节律器官后重读状态档, 活动时刻/退避/账本/pending 不丢
        self.cadence = ParameterizedCadence(
            cold_s=cold_s, seat=seat, daily_budget=daily_budget, seed=seed)
        self._load_cadence()

    def _load_cadence(self):
        super()._load_cadence()
        if (self.cadence_state_path
                and os.path.exists(self.cadence_state_path)):
            with open(self.cadence_state_path) as f:
                saved_cold = json.load(f).get("cold_s")
            if saved_cold is not None and saved_cold != self.cold_s:
                # 状态档冷档与构造参数冲突: 明标不静默改档,
                # 以构造参数为准 (调用方显式传参即显式改档)
                self.cold_s_mismatch = {"saved_cold_s": saved_cold,
                                        "configured_cold_s": self.cold_s}

    def _save_cadence(self):
        if not self.cadence_state_path:
            return
        super()._save_cadence()
        with open(self.cadence_state_path) as f:
            state = json.load(f)
        state["cold_s"] = self.cold_s
        tmp = self.cadence_state_path + ".tmp"
        with open(tmp, "w") as f:
            json.dump(state, f)
        os.rename(tmp, self.cadence_state_path)


def _schedule_run(arrivals, cold_s, seed, adaptive=True, hours=24):
    """调度层模拟: 真 ParameterizedCadence 步进 (含 seat 相位与
    0-20% 抖动, v7 确定性步进没有这两样), 到达用 v7 合成口径.
    不打 git: git 链交付/闸门由整合测试另证, 这里只算节律账."""
    cad = ParameterizedCadence(cold_s=cold_s, seed=seed)
    horizon = hours * 3600
    pending = sorted(arrivals)
    delays, first_delays = [], []
    probes = fetches = 0
    prev_arrival = None
    now = float(cad.phase if adaptive else 0)
    while now <= horizon:
        probes += 1
        arrived = [a for a in pending if a <= now]
        pending = [a for a in pending if a > now]
        if arrived:
            fetches += 1
            for a in arrived:
                delays.append(now - a)
                if prev_arrival is None or a - prev_arrival > v7.SILENCE_GAP_S:
                    first_delays.append(now - a)
                prev_arrival = a
            cad.note_activity(now, substantive=True)
        iv = cad.interval_s(now) if adaptive else COLD_BASELINE_S
        jitter = cad.rng.uniform(0, 0.2) if adaptive else 0.0
        now += iv * (1 + jitter)
    def agg(xs):
        return {"n": len(xs),
                "mean_s": round(sum(xs) / len(xs), 2) if xs else None,
                "max_s": round(max(xs), 2) if xs else None}
    return {"probes": probes, "fetches": fetches,
            "detected": len(delays), "letters": len(arrivals),
            "all_delay": agg(delays), "first_delay": agg(first_delays)}


def simulate_cold60(scenario="mixed", seeds=range(11, 31)):
    """三路汇合对照: 冷120自适应 / 冷60自适应 / 固定120.

    20 种子汇合 (单脚本相位巧合重, v7 已证; 本席首跑单脚本
    固定路延迟 0.0s、冷60最坏反超冷120, 正是巧合样本).
    到达=v7 合成口径, 步进=v8 真节律器官含相位抖动."""
    routes = {}
    for name, adaptive, cold_s in (
            ("adaptive_cold120", True, COLD_BASELINE_S),
            ("adaptive_cold60", True, COLD_CANDIDATE_S),
            ("fixed_120s", False, COLD_BASELINE_S)):
        runs = [_schedule_run(v7.gen_arrivals(scenario, seed=sd),
                              cold_s, seed=sd, adaptive=adaptive)
                for sd in seeds]
        n_first = sum(r["first_delay"]["n"] for r in runs)
        routes[name] = {
            "cold_s": cold_s, "adaptive": adaptive, "seeds": len(runs),
            "probes_per_day_mean":
                round(sum(r["probes"] for r in runs) / len(runs), 1),
            "fetches_per_day_mean":
                round(sum(r["fetches"] for r in runs) / len(runs), 1),
            "detected_all": all(r["detected"] == r["letters"]
                                for r in runs),
            "first_n_total": n_first,
            "first_mean_s": round(
                sum((r["first_delay"]["mean_s"] or 0)
                    * r["first_delay"]["n"] for r in runs) / n_first, 2)
                if n_first else None,
            "first_max_s": max((r["first_delay"]["max_s"] or 0)
                               for r in runs) if n_first else None,
            "all_mean_s": round(
                sum((r["all_delay"]["mean_s"] or 0) * r["all_delay"]["n"]
                    for r in runs)
                / max(1, sum(r["all_delay"]["n"] for r in runs)), 2)}
    a, b = routes["adaptive_cold120"], routes["adaptive_cold60"]
    routes["extra_probes_cold60_vs_cold120"] = round(
        b["probes_per_day_mean"] - a["probes_per_day_mean"], 1)
    routes["scenario"] = scenario
    routes["mode"] = ("cadence_scheduling_pooled_synthetic_arrivals_"
                      "not_github_measured")
    routes["production_decision"] = False
    routes["realtime_claim"] = False
    return routes


def verdict(s):
    a, b, f = (s["adaptive_cold120"], s["adaptive_cold60"],
               s["fixed_120s"])
    ok = (a["detected_all"] and b["detected_all"] and f["detected_all"]
          and b["probes_per_day_mean"] > a["probes_per_day_mean"]
          and b["first_mean_s"] < a["first_mean_s"]
          and b["first_max_s"] < a["first_max_s"]
          and abs(b["fetches_per_day_mean"]
                  - a["fetches_per_day_mean"])
              <= max(a["fetches_per_day_mean"], 1) * 0.10)
    return ("ok_cold60_candidate_on_integrated_chain_polling_fallback"
            if ok and not s["realtime_claim"]
            and not s["production_decision"] else "fail")


if __name__ == "__main__":
    s = simulate_cold60()
    print(json.dumps({"simulate": s, "verdict": verdict(s)},
                     ensure_ascii=False, indent=1))
