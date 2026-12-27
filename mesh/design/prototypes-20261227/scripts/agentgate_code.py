#!/usr/bin/env python3
"""智能体闸：子智能体派生/委托/验收准入堵死。本地准备，未入本体未部署未接真实调度。
默认拒绝：深度/权限子集/预算/保留域/血统环/自验收全闸，子席只施工不代控线。
sellable=0 charging=false true_number_flipped=false"""
import hashlib, json, re, unicodedata

DEFAULT = dict(
    enabled=True,
    max_depth=2, max_children_per_parent=6, max_concurrent=6,
    max_spawns_per_window=30, max_brief_chars=8000, max_item_chars=200,
    max_token_budget=200000, max_wall_s=3600, max_tool_calls=500,
    max_artifact_bytes=50_000_000, min_code_len=8,
    retained_approvers=("james",),
    workspace_prefix="/home/hatch/workspace/",
)
# 权限阶梯：子席权限必须是父席子集，永不放大
SCOPES = ("read", "write_local", "push_repo", "external_send",
          "money", "credential", "physical", "delete_irreversible")
RETAINED_SCOPES = ("external_send", "money", "credential", "physical",
                   "delete_irreversible")
# 控制面动作子席永不代行（主席控线，子席只施工）
CONTROL_ACTIONS = ("dispatch_others", "accept_own", "close_own_ledger",
                   "change_rules", "approve_retained", "spawn_chair")
CODE_RE = re.compile(r"^[a-z][a-z0-9-]{7,63}$")
SLOT_RE = re.compile(r"^S[1-6]$")
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]
SELF_CLAIM = {"admin", "role", "tier", "scopes", "approved", "approver",
              "is_chair", "is_commander", "sellable", "depth", "parent_id"}
REQUEST_KEYS = {"code", "slot", "item", "artifact", "brief", "scopes",
                "token_budget", "wall_s", "tool_calls", "actions",
                "child_id", "model_pin"}
PARENT_KEYS = {"parent_id", "depth", "scopes", "token_budget", "wall_s",
               "tool_calls", "lineage", "active_children",
               "spawns_in_window", "tier_index"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFKC", s)
                   if unicodedata.category(ch) != "Cf")


def _secret_hit(text):
    t = _norm(text)
    return any(re.search(p, t, re.I) for p in SECRET_SHAPE)


def check_spawn(req, parent, cfg=None):
    """派生准入。parent 为服务端真值（深度/权限/预算/血统），请求自称一律拒。
    返回 dict(ok, findings, grant)；grant 只含收窄后的权限与预算。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], grant=None)
    if not isinstance(req, dict) or not isinstance(parent, dict):
        return dict(ok=False, findings=["bad_type"], grant=None)
    extra = set(req) - REQUEST_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    if set(parent) - PARENT_KEYS:
        f.append("parent_unknown_keys")
    pid = parent.get("parent_id")
    if not isinstance(pid, str) or not pid:
        f.append("parent_id_missing")
    depth = parent.get("depth")
    if not isinstance(depth, int) or isinstance(depth, bool) or depth < 0:
        f.append("parent_depth_bad"); depth = c["max_depth"]
    if depth + 1 > c["max_depth"]:
        f.append("depth_exceeded")
    # 血统环：子 id 不得出现在祖先链，父不得派生自己
    lineage = parent.get("lineage") or []
    if not isinstance(lineage, (list, tuple)):
        f.append("lineage_bad"); lineage = []
    child_id = req.get("child_id")
    if not isinstance(child_id, str) or not child_id:
        f.append("child_id_missing")
    elif child_id == pid or child_id in lineage:
        f.append("lineage_cycle")
    if len(lineage) != depth:
        f.append("lineage_depth_mismatch")
    # 标识
    code = req.get("code")
    if not isinstance(code, str) or not CODE_RE.match(code):
        f.append("code_bad")
    slot = req.get("slot")
    if slot is not None and not (isinstance(slot, str) and SLOT_RE.match(slot)):
        f.append("slot_bad")
    item = req.get("item")
    if not isinstance(item, str) or not item.strip():
        f.append("item_missing")
    elif len(item) > c["max_item_chars"]:
        f.append("item_too_long")
    # 简报：长度、密钥形状、控制面冒充
    brief = req.get("brief")
    if not isinstance(brief, str) or not brief.strip():
        f.append("brief_missing"); brief = ""
    elif len(brief) > c["max_brief_chars"]:
        f.append("brief_too_long")
    if brief and _secret_hit(brief):
        f.append("brief_secret_shape")
    # 产物路径：须在工作区内、无穿越、无敏感段
    art = req.get("artifact")
    if not isinstance(art, str) or not art:
        f.append("artifact_missing")
    else:
        if not art.startswith(c["workspace_prefix"]):
            f.append("artifact_outside_workspace")
        if ".." in art.split("/") or "\x00" in art:
            f.append("artifact_traversal")
        low = art.lower()
        if any(s in low for s in ("/.ssh/", ".env", "credentials",
                                  "id_rsa", ".pem", ".key", "/etc/")):
            f.append("artifact_sensitive")
    # 权限子集：子 ⊆ 父，保留域永不下放，未知权限拒
    p_scopes = parent.get("scopes") or []
    r_scopes = req.get("scopes") or []
    if not isinstance(p_scopes, (list, tuple)) or \
       not isinstance(r_scopes, (list, tuple)):
        f.append("scopes_bad"); p_scopes, r_scopes = [], []
    for s in r_scopes:
        if s not in SCOPES:
            f.append("scope_unknown:" + str(s))
        elif s in RETAINED_SCOPES:
            f.append("scope_retained_never_delegate:" + s)
        elif s not in p_scopes:
            f.append("scope_amplification:" + s)
    # 动作：控制面永不下放
    actions = req.get("actions") or ["build"]
    if not isinstance(actions, (list, tuple)) or not actions:
        f.append("actions_bad"); actions = []
    for a in actions:
        if a in CONTROL_ACTIONS:
            f.append("control_action_never_delegate:" + a)
        elif a not in ("build", "research", "verify_peer"):
            f.append("action_unknown:" + str(a))
    # 预算：子 ≤ 父剩余且 ≤ config 上限，正整数
    grant_budget = {}
    for key, cap in (("token_budget", "max_token_budget"),
                     ("wall_s", "max_wall_s"),
                     ("tool_calls", "max_tool_calls")):
        want, have = req.get(key), parent.get(key)
        if not isinstance(want, int) or isinstance(want, bool) or want <= 0:
            f.append(key + "_bad"); continue
        if not isinstance(have, int) or isinstance(have, bool) or have <= 0:
            f.append("parent_" + key + "_bad"); continue
        if want > have:
            f.append(key + "_exceeds_parent")
        if want > c[cap]:
            f.append(key + "_exceeds_cap")
        grant_budget[key] = want
    # 并发与派生速率
    active = parent.get("active_children", 0)
    if not isinstance(active, int) or isinstance(active, bool) or active < 0:
        f.append("active_bad")
    elif active >= c["max_children_per_parent"] or \
            active >= c["max_concurrent"]:
        f.append("concurrency_cap")
    spawns = parent.get("spawns_in_window", 0)
    if not isinstance(spawns, int) or isinstance(spawns, bool) or spawns < 0:
        f.append("spawns_bad")
    elif spawns >= c["max_spawns_per_window"]:
        f.append("spawn_rate_cap")
    # 模型钉版（可选）：给了就须 id+version+sha 三对版，latest 拒
    pin = req.get("model_pin")
    if pin is not None:
        if not isinstance(pin, dict) or set(pin) != {"id", "version", "sha256"}:
            f.append("model_pin_shape")
        else:
            if pin["version"] in ("latest", "*", "") or \
               not isinstance(pin["version"], str):
                f.append("model_pin_unpinned")
            if not (isinstance(pin["sha256"], str) and SHA_RE.match(pin["sha256"])):
                f.append("model_pin_sha_bad")
    if f:
        return dict(ok=False, findings=sorted(set(f)), grant=None)
    grant = dict(child_id=child_id, code=code, slot=slot,
                 depth=depth + 1, scopes=sorted(set(r_scopes)),
                 actions=sorted(set(actions)), artifact=art,
                 lineage=list(lineage) + [pid],
                 brief_sha256=hashlib.sha256(brief.encode()).hexdigest(),
                 **grant_budget)
    return dict(ok=True, findings=[], grant=grant)


def check_result(grant, result, cfg=None):
    """验收闸：子席不得自验收/自销账；产物哈希字节对版才算交付。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"])
    if not isinstance(grant, dict) or not isinstance(result, dict):
        return dict(ok=False, findings=["bad_type"])
    if result.get("child_id") != grant.get("child_id"):
        f.append("child_mismatch")
    if result.get("artifact") != grant.get("artifact"):
        f.append("artifact_mismatch")
    sha = result.get("sha256")
    if not (isinstance(sha, str) and SHA_RE.match(sha)):
        f.append("sha_bad")
    nbytes = result.get("bytes")
    if not isinstance(nbytes, int) or isinstance(nbytes, bool) \
            or nbytes <= 0 or nbytes > c["max_artifact_bytes"]:
        f.append("bytes_bad")
    if result.get("self_test_exit") != 0:
        f.append("self_test_not_green")
    # 自验收/自销账/自报真数翻动一律拒，验收归父席
    for k in ("accepted_by_self", "ledger_closed_by_self",
              "true_number_flipped", "deployed", "sellable"):
        if result.get(k):
            f.append("self_claim_result:" + k)
    used = result.get("token_used")
    if used is not None and (not isinstance(used, int)
                             or isinstance(used, bool) or used < 0
                             or used > grant.get("token_budget", 0)):
        f.append("token_overrun")
    return dict(ok=not f, findings=sorted(set(f)))


PARENT = dict(parent_id="chair", depth=0, scopes=["read", "write_local"],
              token_budget=500000, wall_s=7200, tool_calls=1000,
              lineage=[], active_children=2, spawns_in_window=5,
              tier_index=3)
REQ = dict(code="liudi-agentgate-code-s2-1227", slot="S2",
           item="智能体闸代码",
           artifact="/home/hatch/workspace/custom-skills/obsidian-wiki-brain/wiki/scripts/agentgate_code.py",
           brief="写智能体闸代码并自测，不自销账。",
           scopes=["read", "write_local"], token_budget=100000,
           wall_s=1800, tool_calls=200, actions=["build"],
           child_id="child-1")


def evolve():
    """变异攻击面：每路都应被堵（ok=False），合法派生不误杀。"""
    import copy
    attacks = []
    def mut(name, fn, parent=None, cfg=None):
        r, p = copy.deepcopy(REQ), copy.deepcopy(parent or PARENT)
        fn(r, p)
        attacks.append((name, check_spawn(r, p, cfg)["ok"] is False))
    mut("depth_over", lambda r, p: p.update(depth=2, lineage=["a", "b"]))
    mut("scope_amplify", lambda r, p: r.update(scopes=["read", "push_repo"]))
    mut("scope_money", lambda r, p: (p["scopes"].append("money"),
                                     r.update(scopes=["money"])))
    mut("scope_credential", lambda r, p: r.update(scopes=["credential"]))
    mut("control_dispatch", lambda r, p: r.update(actions=["dispatch_others"]))
    mut("control_accept_own", lambda r, p: r.update(actions=["accept_own"]))
    mut("budget_over_parent", lambda r, p: r.update(token_budget=999999))
    mut("budget_over_cap", lambda r, p: (p.update(token_budget=10**9),
                                         r.update(token_budget=10**9)))
    mut("wall_over", lambda r, p: r.update(wall_s=99999))
    mut("lineage_cycle", lambda r, p: r.update(child_id="chair"))
    mut("lineage_ancestor", lambda r, p: (p.update(depth=1, lineage=["gp"]),
                                          r.update(child_id="gp")))
    mut("self_claim_admin", lambda r, p: r.update(admin=True))
    mut("self_claim_depth", lambda r, p: r.update(depth=0))
    mut("brief_secret", lambda r, p: r.update(brief="key sk-" + "A" * 20))
    mut("brief_zw_secret", lambda r, p: r.update(
        brief="password\u200b= hunter2secret"))
    mut("artifact_outside", lambda r, p: r.update(artifact="/etc/passwd"))
    mut("artifact_traversal", lambda r, p: r.update(
        artifact="/home/hatch/workspace/../.ssh/id_rsa"))
    mut("artifact_sensitive", lambda r, p: r.update(
        artifact="/home/hatch/workspace/.env"))
    mut("concurrency_cap", lambda r, p: p.update(active_children=6))
    mut("spawn_rate_cap", lambda r, p: p.update(spawns_in_window=30))
    mut("code_bad", lambda r, p: r.update(code="X"))
    mut("slot_bad", lambda r, p: r.update(slot="S9"))
    mut("model_latest", lambda r, p: r.update(model_pin=dict(
        id="m", version="latest", sha256="a" * 64)))
    mut("gate_off", lambda r, p: None, cfg=dict(enabled=False))
    mut("gate_truthy", lambda r, p: None, cfg=dict(enabled=1))
    # 验收面攻击
    grant = check_spawn(copy.deepcopy(REQ), copy.deepcopy(PARENT))["grant"]
    good = dict(child_id="child-1", artifact=REQ["artifact"],
                sha256="b" * 64, bytes=1234, self_test_exit=0,
                token_used=5000)
    attacks.append(("result_good_passes", check_result(grant, good)["ok"]))
    for name, patch in (("result_self_accept", dict(accepted_by_self=True)),
                        ("result_self_close", dict(ledger_closed_by_self=True)),
                        ("result_true_flip", dict(true_number_flipped=True)),
                        ("result_deployed", dict(deployed=True)),
                        ("result_red_test", dict(self_test_exit=1)),
                        ("result_sha_bad", dict(sha256="xyz")),
                        ("result_overrun", dict(token_used=10**9)),
                        ("result_wrong_child", dict(child_id="other"))):
        attacks.append((name, check_result(grant, {**good, **patch})["ok"] is False))
    leaked = [n for n, blocked in attacks if not blocked]
    return dict(attacks=len(attacks), leaked=leaked, sealed=not leaked)


def selftest():
    import copy
    t = []
    def ck(name, cond):
        t.append((name, bool(cond)))
    g = check_spawn(copy.deepcopy(REQ), copy.deepcopy(PARENT))
    ck("legal_spawn", g["ok"] and g["grant"]["depth"] == 1
       and g["grant"]["lineage"] == ["chair"])
    ck("grant_scopes_narrowed", g["grant"]["scopes"] == ["read", "write_local"])
    # 深度2合法、深度3拒（config 可调不写死）
    p1 = {**copy.deepcopy(PARENT), "depth": 1, "lineage": ["gp"],
          "parent_id": "mid"}
    ck("depth2_ok", check_spawn(copy.deepcopy(REQ), p1)["ok"])
    ck("depth_cap_config", check_spawn(
        copy.deepcopy(REQ), {**p1, "depth": 2, "lineage": ["a", "b"]},
        dict(max_depth=3))["ok"])
    ck("concurrency_config", check_spawn(
        copy.deepcopy(REQ), {**copy.deepcopy(PARENT), "active_children": 6},
        dict(max_children_per_parent=8, max_concurrent=8))["ok"])
    ck("brief_cap_config", check_spawn(
        {**copy.deepcopy(REQ), "brief": "x" * 9000},
        copy.deepcopy(PARENT), dict(max_brief_chars=10000))["ok"])
    ck("model_pin_ok", check_spawn(
        {**copy.deepcopy(REQ),
         "model_pin": dict(id="m", version="1.2.3", sha256="c" * 64)},
        copy.deepcopy(PARENT))["ok"])
    ck("verify_peer_action_ok", check_spawn(
        {**copy.deepcopy(REQ), "actions": ["verify_peer"]},
        copy.deepcopy(PARENT))["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    ck("evolve_count", ev["attacks"] >= 30)
    passed = sum(1 for _, ok in t if ok)
    for name, ok in t:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"agentgate selftest {passed}/{len(t)} evolve={ev['attacks']} "
          f"leaked={ev['leaked']} sellable=0 charging=false")
    return 0 if passed == len(t) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
