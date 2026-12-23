"""Industry aggregate prototype: min cohort 50, consent-gated, de-identified.
Rules (2026-12-19 finalised): user data sovereignty, platform/admin cannot
view raw; only per-category explicitly consented aggregate enters industry
data; min group 50 provisional adjustable; noise + one-cycle delay;
categories bind 17 categories; consent default off, revocable.
Dual-route vs Aladdin: user-real weight 0.7, divergence 20% flag (pending).
"""
import hashlib, json, random, statistics

MIN_COHORT = 50  # provisional, adjustable
CATEGORIES_17 = [f"cat{i:02d}" for i in range(1, 18)]
NOISE_SCALE = 0.02  # relative gaussian noise on mean
USER_WEIGHT = 0.7
DIVERGENCE = 0.20

class ConsentRegistry:
    """Per user per category consent, default off, revocable."""
    def __init__(self):
        self._c = {}
    def grant(self, user, category):
        assert category in CATEGORIES_17
        self._c[(user, category)] = True
    def revoke(self, user, category):
        self._c[(user, category)] = False
    def allowed(self, user, category):
        return self._c.get((user, category), False)

def aggregate(records, consent, category, cycle, rng=None):
    """records: [{user, category, value, cycle}]. Returns aggregate or None.
    Only consented, same category, previous cycle (one-cycle delay).
    Output carries no user ids / raw values."""
    rng = rng or random.Random(42)
    vals = [r["value"] for r in records
            if r["category"] == category and r["cycle"] == cycle - 1
            and consent.allowed(r["user"], category)]
    # one contribution per user: dedupe by user keeping last
    by_user = {}
    for r in records:
        if r["category"] == category and r["cycle"] == cycle - 1 and consent.allowed(r["user"], category):
            by_user[r["user"]] = r["value"]
    vals = list(by_user.values())
    if len(vals) < MIN_COHORT:
        return {"category": category, "cycle": cycle, "status": "suppressed",
                "reason": f"cohort {len(vals)} < {MIN_COHORT}", "n": len(vals)}
    mean = statistics.fmean(vals)
    noisy = mean * (1 + rng.gauss(0, NOISE_SCALE))
    return {"category": category, "cycle": cycle, "status": "published",
            "n": len(vals), "mean_noisy": round(noisy, 4),
            "median_bucket": round(statistics.median(vals), 1),
            "source": "user-aggregate-consented", "delay_cycles": 1}

def dual_route(user_agg_mean, aladdin_mean):
    """Cross-check user aggregate vs Aladdin; flag divergence >20%."""
    if user_agg_mean is None or aladdin_mean in (None, 0):
        return {"verdict": "待补", "combined": None}
    div = abs(user_agg_mean - aladdin_mean) / abs(aladdin_mean)
    combined = USER_WEIGHT * user_agg_mean + (1 - USER_WEIGHT) * aladdin_mean
    return {"verdict": "divergence-flag" if div > DIVERGENCE else "consistent",
            "divergence": round(div, 4), "combined": round(combined, 4),
            "user_weight": USER_WEIGHT}
