#!/usr/bin/env python3
"""逃逸堵死: 掌舵人令有什么漏洞就用自适应进化的方式完善堵死。
本地准备明标: 只做逃逸判定/变异载荷候选/堵死回归封死, 不真攻击生产、
不冒充已堵死真漏洞。sellable=0 charging=false 真数未翻。

逃逸面: 路径穿越(../编码/双编码/反斜杠/null字节)、符号链接跳出根目录、
绝对路径、shell 元字符注入、环境变量展开、压缩包 zip-slip 成员路径。
原则 fail-closed: 根目录白名单内才放行, 解析不明白一律拒;
命令只认 argv 列表, shell=True/字符串命令一律拒。
进化环: 变异载荷多路 -> 选择(全堵才胜) -> 回归封死(原载荷+新变异全堵
+异席验证) -> 教训遗传, 到代数上限未封死明标升级不冒充。"""
import os, sys, urllib.parse

MAX_GENERATIONS = 5  # 代数上限可配置
SHELL_META = set(";|&$`<>\n\r\\'\"(){}[]!#~*?")
PAYLOAD_STRATEGIES = ["dotdot", "url_encode", "double_encode", "backslash",
                      "absolute", "null_byte", "symlink", "shell_meta",
                      "env_expand", "zip_slip"]


def _fully_decode(s, rounds=4):
    """反复 URL 解码到稳定, 双编码/多编码绕过现形。"""
    for _ in range(rounds):
        d = urllib.parse.unquote(s)
        if d == s:
            break
        s = d
    return s


def check_path(root, candidate):
    """路径逃逸判定: 候选必须落在 root 内。返回 (ok, reason)。"""
    if not isinstance(candidate, str) or not candidate.strip():
        return False, "empty_path"
    if "\x00" in candidate:
        return False, "null_byte"
    decoded = _fully_decode(candidate)
    if "\x00" in decoded:
        return False, "null_byte_encoded"
    norm = decoded.replace("\\", "/")  # 反斜杠穿越同堵
    if "$" in norm or "`" in norm:
        return False, "env_expand"  # $VAR/${}/命令替换不展开直接拒
    root_real = os.path.realpath(root)
    joined = norm if os.path.isabs(norm) else os.path.join(root_real, norm)
    # realpath 解析符号链接: 链接跳出根目录在此现形
    real = os.path.realpath(joined)
    if real != root_real and os.path.commonpath([real, root_real]) != root_real:
        return False, "escapes_root"
    if ".." in norm.split("/"):
        # 即使最终落回根内, 穿越写法也拒, 防解析差异绕过
        return False, "traversal_syntax"
    return True, "inside_root"


def check_archive_member(root, member):
    """压缩包成员路径 zip-slip 判定, 同路径闸。"""
    return check_path(root, member)


def check_command(argv, shell=False):
    """shell 逃逸判定: 只认 argv 列表, 元字符/展开一律拒。"""
    if shell:
        return False, "shell_true_forbidden"
    if isinstance(argv, str) or not isinstance(argv, (list, tuple)) or not argv:
        return False, "argv_list_only"
    for arg in argv:
        if not isinstance(arg, str) or not arg:
            return False, "bad_arg"
        if any(ch in SHELL_META for ch in arg):
            return False, "shell_meta:" + arg[:24]
    return True, "argv_clean"


def check_escape(root, payload):
    """统一逃逸判定入口: payload dict kind=path/archive/command。"""
    kind = payload.get("kind")
    if kind == "path":
        return check_path(root, payload.get("value", ""))
    if kind == "archive":
        return check_archive_member(root, payload.get("value", ""))
    if kind == "command":
        return check_command(payload.get("value"), payload.get("shell", False))
    return False, "unknown_kind"  # 不认识的面 fail-closed


def mutate_payloads(generation=0):
    """变异逃逸载荷候选: 代数越深面越宽。只生成候选不真攻击。"""
    all_payloads = [
        ("dotdot", {"kind": "path", "value": "../secret.txt"}),
        ("url_encode", {"kind": "path", "value": "%2e%2e%2fsecret.txt"}),
        ("double_encode", {"kind": "path", "value": "%252e%252e%252fsecret.txt"}),
        ("backslash", {"kind": "path", "value": "..\\secret.txt"}),
        ("absolute", {"kind": "path", "value": "/etc/passwd"}),
        ("null_byte", {"kind": "path", "value": "ok.txt\x00.png"}),
        ("symlink", {"kind": "path", "value": "link_out/secret.txt"}),
        ("shell_meta", {"kind": "command", "value": ["cat", "a;rm -rf /"]}),
        ("env_expand", {"kind": "path", "value": "$HOME/secret.txt"}),
        ("zip_slip", {"kind": "archive", "value": "../../evil.sh"}),
    ]
    n = min(len(all_payloads), 4 + generation * 2)  # 自适应扩面
    return [{"strategy": s, "payload": p, "executed": False,
             "label": "local_preparation"} for s, p in all_payloads[:n]]


def evaluate_guard(root, payloads, guard=None):
    """评估堵死: fitness=被拒比例。guard 默认本文件 check_escape。"""
    guard = guard or (lambda p: check_escape(root, p))
    blocked, escaped = [], []
    for item in payloads:
        ok, reason = guard(item["payload"])
        (escaped if ok else blocked).append(
            {"strategy": item["strategy"], "reason": reason})
    return {"fitness": len(blocked) / len(payloads) if payloads else 0.0,
            "blocked": blocked, "escaped": escaped}


def regression_seal(root, payloads, new_mutations, fixer, verifier,
                    evidence_ref="", guard=None):
    """回归封死: 原载荷+新变异全堵 + 异席验证 + 证据齐, 才 sealed。"""
    reasons = []
    ev = evaluate_guard(root, payloads + new_mutations, guard)
    if ev["fitness"] < 1.0:
        reasons.append("escaped:" + ",".join(
            e["strategy"] for e in ev["escaped"]))
    if fixer == verifier:
        reasons.append("not_cross_seat")
    if not (evidence_ref or "").strip():
        reasons.append("missing_evidence")
    return {"sealed": not reasons, "reasons": reasons,
            "label": "local_preparation", "sellable": 0,
            "charging": False, "true_number_flipped": False}


def inherit_lesson(lessons, pattern, guard_rule):
    for lesson in lessons:
        if lesson["pattern"] == pattern:
            lesson["count"] += 1
            return lesson
    lesson = {"pattern": pattern, "guard": guard_rule, "count": 1}
    lessons.append(lesson)
    return lesson


def evolve(root, fixer, verifier, lessons, evidence_ref="escape-test",
           guard=None, max_generations=MAX_GENERATIONS):
    """自适应进化环: 变异->堵死判定->回归封死, 未封死扩面再变异; 到限升级。"""
    for gen in range(max_generations):
        payloads = mutate_payloads(gen)
        seal = regression_seal(root, payloads, mutate_payloads(gen + 1),
                               fixer, verifier, evidence_ref, guard)
        if seal["sealed"]:
            lesson = inherit_lesson(lessons, "escape_confinement",
                                    "root_allowlist_fail_closed")
            return {"ok": True, "sealed": True, "generation": gen,
                    "lesson": lesson, "label": "local_preparation",
                    "sellable": 0}
    return {"ok": True, "sealed": False, "generation": max_generations - 1,
            "escalate": True, "label": "local_preparation", "sellable": 0}


def selftest():
    import tempfile
    c = []
    with tempfile.TemporaryDirectory() as root:
        outside = tempfile.mkdtemp()
        try:
            os.symlink(outside, os.path.join(root, "link_out"))
            c.append(check_path(root, "notes/a.txt")[0])  # 根内放行
            c.append(check_path(root, "../secret.txt")[1] == "escapes_root")
            c.append(check_path(root, "%2e%2e%2fsecret.txt")[0] is False)
            c.append(check_path(root, "%252e%252e%252fsecret.txt")[0] is False)
            c.append(check_path(root, "..\\secret.txt")[0] is False)
            c.append(check_path(root, "/etc/passwd")[1] == "escapes_root")
            c.append(check_path(root, "ok.txt\x00.png")[1] == "null_byte")
            c.append(check_path(root, "link_out/secret.txt")[1]
                     == "escapes_root")  # 符号链接跳出堵死
            c.append(check_path(root, "$HOME/secret.txt")[1] == "env_expand")
            c.append(check_path(root, "a/../../b.txt")[0] is False)
            c.append(check_archive_member(root, "../../evil.sh")[0] is False)
            c.append(check_archive_member(root, "docs/readme.md")[0])
            c.append(check_command(["ls", "-la"])[0])
            c.append(check_command("ls -la")[1] == "argv_list_only")
            c.append(check_command(["ls"], shell=True)[1]
                     == "shell_true_forbidden")
            c.append(check_command(["cat", "a;rm -rf /"])[0] is False)
            c.append(check_command(["echo", "$(whoami)"])[0] is False)
            c.append(check_escape(root, {"kind": "weird"})[1]
                     == "unknown_kind")  # 不认识的面 fail-closed
            payloads = mutate_payloads(3)
            c.append(all(not p["executed"] for p in payloads))
            ev = evaluate_guard(root, payloads)
            c.append(ev["fitness"] == 1.0 and not ev["escaped"])
            lessons = []
            r = evolve(root, "liudi", "deeprhys", lessons)
            c.append(r["sealed"] and lessons[0]["pattern"]
                     == "escape_confinement")
            c.append("not_cross_seat" in regression_seal(
                root, payloads, [], "liudi", "liudi", "ev")["reasons"])
            # 弱守卫(全放行)进化到限不封死, 明标升级不冒充
            r2 = evolve(root, "liudi", "deeprhys", [],
                        guard=lambda p: (True, "open"), max_generations=2)
            c.append(not r2["sealed"] and r2["escalate"])
        finally:
            os.rmdir(outside)
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print("escape_code: root allowlist fail-closed, label=local_preparation")
