"""信到即醒 v9: 冷档 60 两席候选包样机.

承 batch1705 v8 (冷档60接整合链 13/13, 第一封平均 68.46->31.81s、
探询 +4.5%、fetch 近相等, production_decision=false). v8 是指挥官席
本地样机, 六弟席没有同口径包: 依赖链 v4/v5/v6/v7 靠 batch 相对
路径加载, 拷走单文件即断. v9 补两席同装这一格, 不改前版一字:

 1. bundle/ 自包含: v4-v8 代码+ v8 自测逐字节原样, 目录镜像
    batch 路径 (bundle/batchXXXX/...) 使相对加载原样成立,
    整包拷到任一席即可跑, 不依赖指挥官席 batch 树.
 2. 两席配置: commander/liudi 同冷档60/热10/温30/预算占位,
    seat 相位错峰 (v5 seat 哈希) 两席首探不齐秒; 配置生成
    与校验一处, 口径漂移即报错.
 3. manifest 核验: 逐件字节+sha256, 装席先对哈希; 篡改/缺件
    明标点名, 不带病装席.
 4. 回执三数: v8 本体哈希前8 / 自测通过数 / 本席冷档+相位,
    与格式拦截同装包回执同形; 未装写待装, 不冒充同装生效.
 5. 回滚: 一键生成冷120基线配置 (v6 现行口径), 状态档
    cold_s 冲突由 v8 明标 cold_s_mismatch 不静默改档.

诚实边界: 候选包样机, production_decision=false 写死, 启用
生产恒拒 (须真实限流实测校准+指挥官裁定+F3 时点保留);
realtime_claim=false, 冷60第一封最坏仍约69s, 真实时需
webhook/门铃 F3. 现行仍信即门铃 2 分钟轮询. 脑登记待
embedding; 判定 2026-12-25 随协同通讯一并对账.
"""
import hashlib
import importlib.util
import json
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
BUNDLE = os.path.join(_HERE, "bundle")
MANIFEST_PATH = os.path.join(_HERE, "manifest.json")

SEATS = ("commander", "liudi")
COLD_CANDIDATE_S = 60
COLD_BASELINE_S = 120
HOT_S = 10
WARM_S = 30
DAILY_PROBE_BUDGET_PLACEHOLDER = 20000  # v5 占位模型值, 非实测限流
PRODUCTION_DECISION = False
REALTIME_CLAIM = False

BUNDLE_FILES = (
    "batch1627/comms-wake-probe-v4/comms_wake_probe_v4.py",
    "batch1655/comms-wake-probe-v5/comms_wake_probe_v5.py",
    "batch1663/comms-wake-probe-v6/comms_wake_probe_v6.py",
    "batch1687/comms-wake-probe-v7/comms_wake_probe_v7.py",
    "batch1705/comms-wake-probe-v8/comms_wake_probe_v8.py",
    "batch1705/comms-wake-probe-v8/test_comms_wake_probe_v8.py",
)
V8_REL = "batch1705/comms-wake-probe-v8/comms_wake_probe_v8.py"


def _sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_manifest(bundle=BUNDLE):
    files = {}
    for rel in BUNDLE_FILES:
        p = os.path.join(bundle, rel)
        files[rel] = {"bytes": os.path.getsize(p), "sha256": _sha256(p)}
    return {"pack": "comms-wake-probe-v9", "cold_candidate_s": 60,
            "production_decision": False, "realtime_claim": False,
            "files": files}


def verify_manifest(bundle=BUNDLE, manifest=None):
    """装席核验: 缺件/字节漂移/哈希漂移逐件点名, 全对才 ok."""
    if manifest is None:
        with open(MANIFEST_PATH) as f:
            manifest = json.load(f)
    problems = []
    for rel, meta in manifest["files"].items():
        p = os.path.join(bundle, rel)
        if not os.path.exists(p):
            problems.append({"file": rel, "problem": "missing"})
            continue
        if os.path.getsize(p) != meta["bytes"]:
            problems.append({"file": rel, "problem": "bytes_drift",
                             "expected": meta["bytes"],
                             "actual": os.path.getsize(p)})
        elif _sha256(p) != meta["sha256"]:
            problems.append({"file": rel, "problem": "sha256_drift"})
    return {"ok": not problems, "problems": problems,
            "checked": len(manifest["files"])}


def load_bundled_v8(bundle=BUNDLE):
    path = os.path.join(bundle, V8_REL)
    spec = importlib.util.spec_from_file_location(
        "comms_wake_probe_v8_bundled", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def seat_config(seat, cold_s=COLD_CANDIDATE_S, bundle=BUNDLE):
    """两席同口径配置. 相位取 v5 seat 哈希 (错峰), 冷档只许候选/
    基线两档, 其余拒绝防口径漂移."""
    if seat not in SEATS:
        raise ValueError(f"seat={seat} 不在两席 {SEATS}")
    if cold_s not in (COLD_CANDIDATE_S, COLD_BASELINE_S):
        raise ValueError(f"cold_s={cold_s} 只许候选60/基线120")
    v8 = load_bundled_v8(bundle)
    cad = v8.ParameterizedCadence(cold_s=cold_s, seat=seat)
    return {"seat": seat, "cold_s": cold_s, "hot_s": HOT_S,
            "warm_s": WARM_S, "phase_s": cad.phase,
            "daily_probe_budget_placeholder":
                DAILY_PROBE_BUDGET_PLACEHOLDER,
            "production_decision": False, "realtime_claim": False,
            "fallback": "polling_2min_current"}


def rollback_config(seat, bundle=BUNDLE):
    """回滚=v6 现行冷120基线配置; 状态档冲突由 v8 明标."""
    cfg = seat_config(seat, cold_s=COLD_BASELINE_S, bundle=bundle)
    cfg["rollback_to"] = "v6_cold120_baseline"
    return cfg


def receipt_three_numbers(seat, selftest_passed, bundle=BUNDLE):
    """装席回执三数: v8 哈希前8 / 自测通过数 / 冷档+相位.
    selftest_passed=None 写待装, 不冒充已同装."""
    cfg = seat_config(seat, bundle=bundle)
    return {"seat": seat,
            "v8_sha256_8": _sha256(os.path.join(bundle, V8_REL))[:8],
            "selftest": (f"{selftest_passed}/13"
                         if selftest_passed is not None else "待装"),
            "cold_s": cfg["cold_s"], "phase_s": cfg["phase_s"],
            "two_seat_install_effective": False}


def enable_production(*_a, **_kw):
    raise PermissionError(
        "PRODUCTION_RESERVED: 冷60候选上生产须真实限流实测校准"
        "+指挥官裁定+F3时点, 样机恒拒")


def verdict(bundle=BUNDLE):
    v = verify_manifest(bundle=bundle)
    cfgs = [seat_config(s, bundle=bundle) for s in SEATS]
    ok = (v["ok"] and all(c["cold_s"] == 60 for c in cfgs)
          and cfgs[0]["phase_s"] != cfgs[1]["phase_s"]
          and not PRODUCTION_DECISION and not REALTIME_CLAIM)
    return ("ok_cold60_two_seat_candidate_pack_not_production"
            if ok else "fail")


if __name__ == "__main__":
    print(json.dumps(
        {"verify": verify_manifest(),
         "configs": [seat_config(s) for s in SEATS],
         "verdict": verdict()}, ensure_ascii=False, indent=1))
