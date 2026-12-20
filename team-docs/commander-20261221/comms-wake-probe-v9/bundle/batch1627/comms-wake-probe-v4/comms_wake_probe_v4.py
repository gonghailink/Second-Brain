"""信到即醒 v4: fetch 触发段样机 (承 batch1617 v3 账本目录监听 13/13).

v3 缺口: 本地目录监听只通"信已落本地账本之后"; GitHub 推送 -> 本地 pull
这一段仍靠 2 分钟轮询 (期望约 60s / 最坏 120s, 模型值).
v4 补触发段四格, 全程不碰工作树 (pull 除外且有脏树闸):
 1. 轻探: git ls-remote 查远端 HEAD, 与状态档 last_remote_head 比;
    未变不 fetch (省传输), 变了才 fetch.
 2. fetch 后 diff --name-status old..new, 只看 mesh/events/**/*.json
    新增/修改; 用 git show 读远端 blob 分流 (实质唤醒/心跳登记/
    自家忽略/坏信死信/同号修改 overwrite_alert), 不 checkout.
 3. 触发判定: 有实质/覆盖 -> pull_recommended + wake_after_pull 清单;
    pull_if_clean 只在工作树干净时 ff-only 拉, 脏树拒绝不强拉
    (照现行轮询口径), 拉完文件落账本目录, 接 v3 inotify 唤醒.
 4. 失败面: ls-remote/fetch 失败计数, 连续 3 次告警, 退避建议
    指数封顶; 状态档落盘, 重启不重复唤醒.
诚实边界: 本地 bare 仓模拟远端, 延迟是同机文件系统数, 不是 GitHub
跨网数; ls-remote 轮询间隔多密才不撞 GitHub 限流未测, 真实时仍需
webhook/门铃 (统一图纸 F3), realtime_claim=false 写死. 未接生产,
现行仍信即门铃 2 分钟轮询.
"""
import hashlib, json, os, statistics, subprocess, tempfile, time

CRED_KEYS = {"token", "secret", "password", "api_key", "credential"}
LETTER_PREFIX = "mesh/events/"


def _git(repo, *args, timeout=30):
    return subprocess.run(["git", "-C", repo, *args],
                          capture_output=True, text=True, timeout=timeout)


def classify_blob(path, raw, peer_prefix="LIUDI", own_prefix="CMD"):
    """分流一封远端 blob. 返回 (kind, letter_id, sha256|detail)."""
    stem = os.path.splitext(os.path.basename(path))[0]
    if stem.startswith(own_prefix):
        return ("own", stem, "own_letter")
    if not stem.startswith(peer_prefix):
        return ("ignore", stem, "not_peer")
    try:
        letter = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return ("dead_letter", stem, "bad_json")
    if letter.get("id") != stem:
        return ("dead_letter", stem, "id_mismatch")
    if CRED_KEYS & set(letter):
        return ("dead_letter", stem, "credential_field")
    digest = hashlib.sha256(raw).hexdigest()
    if letter.get("title", "").startswith("【心跳】"):
        return ("heartbeat", stem, digest)
    return ("wake", stem, digest)


class FetchTrigger:
    """远端新提交探测: ls-remote 轻探 -> fetch -> diff 分流 -> 触发判定."""

    def __init__(self, repo, remote="origin", branch="main",
                 peer_prefix="LIUDI", own_prefix="CMD", state_path=None):
        self.repo, self.remote, self.branch = repo, remote, branch
        self.peer, self.own = peer_prefix, own_prefix
        self.state_path = state_path
        self.last_remote_head = None
        self.seen = {}
        self.consecutive_failures = 0
        self.stats = {"ls_remote": 0, "fetch": 0, "fetch_skipped_unchanged": 0}
        if state_path and os.path.exists(state_path):
            with open(state_path) as f:
                s = json.load(f)
            self.last_remote_head = s.get("last_remote_head")
            self.seen = s.get("seen", {})
            self.consecutive_failures = s.get("consecutive_failures", 0)

    def _save_state(self):
        if not self.state_path:
            return
        tmp = self.state_path + ".tmp"
        with open(tmp, "w") as f:
            json.dump({"last_remote_head": self.last_remote_head,
                       "seen": self.seen,
                       "consecutive_failures": self.consecutive_failures}, f)
        os.rename(tmp, self.state_path)

    def _remote_head(self):
        self.stats["ls_remote"] += 1
        r = _git(self.repo, "ls-remote", self.remote,
                 f"refs/heads/{self.branch}")
        if r.returncode != 0 or not r.stdout.split():
            return None
        return r.stdout.split()[0]

    def backoff_s(self, base_s=10, cap_s=300):
        if self.consecutive_failures == 0:
            return base_s
        return min(cap_s, base_s * (2 ** self.consecutive_failures))

    def poll_once(self, baseline=False):
        """探一轮. 返回判定 dict; baseline=True 只登记远端现状不唤醒."""
        head = self._remote_head()
        if head is None:
            self.consecutive_failures += 1
            self._save_state()
            return {"status": "probe_failed",
                    "consecutive_failures": self.consecutive_failures,
                    "alert": self.consecutive_failures >= 3,
                    "backoff_s": self.backoff_s(),
                    "wake_after_pull": [], "pull_recommended": False}
        self.consecutive_failures = 0
        if head == self.last_remote_head:
            self.stats["fetch_skipped_unchanged"] += 1
            self._save_state()
            return {"status": "unchanged", "remote_head": head,
                    "wake_after_pull": [], "pull_recommended": False}
        old = self.last_remote_head
        r = _git(self.repo, "fetch", "-q", self.remote, self.branch)
        self.stats["fetch"] += 1
        if r.returncode != 0:
            self.consecutive_failures += 1
            self._save_state()
            return {"status": "fetch_failed",
                    "consecutive_failures": self.consecutive_failures,
                    "alert": self.consecutive_failures >= 3,
                    "backoff_s": self.backoff_s(),
                    "wake_after_pull": [], "pull_recommended": False}
        events = self._diff_events(old, head)
        self.last_remote_head = head
        wakes = []
        for kind, lid in events:
            if kind in ("wake", "overwrite_alert") and not baseline:
                wakes.append((kind, lid))
        self._save_state()
        return {"status": "baseline" if baseline else "new_commit",
                "remote_head": head, "events": events,
                "wake_after_pull": wakes,
                "pull_recommended": bool(events) and not baseline}

    def _diff_events(self, old, new):
        if old:
            r = _git(self.repo, "diff", "--name-status", old, new)
            rows = [ln.split("\t") for ln in r.stdout.splitlines() if ln]
            changed = [(row[0], row[-1]) for row in rows]
        else:
            r = _git(self.repo, "ls-tree", "-r", "--name-only", new)
            changed = [("A", p) for p in r.stdout.splitlines() if p]
        events = []
        for status, path in changed:
            if not (path.startswith(LETTER_PREFIX) and path.endswith(".json")):
                continue
            if status.startswith("D"):
                continue
            show = _git(self.repo, "show", f"{new}:{path}")
            if show.returncode != 0:
                continue
            kind, lid, detail = classify_blob(
                path, show.stdout.encode(), self.peer, self.own)
            if kind in ("own", "ignore"):
                continue
            if kind == "dead_letter":
                if lid not in self.seen:
                    self.seen[lid] = "dead:" + detail
                    events.append((kind, lid))
                continue
            prev = self.seen.get(lid)
            if prev == detail:
                continue
            self.seen[lid] = detail
            if kind == "heartbeat":
                events.append((kind, lid))
            elif prev is not None or status.startswith("M"):
                events.append(("overwrite_alert", lid))
            else:
                events.append(("wake", lid))
        return events

    def pull_if_clean(self):
        """工作树干净才 ff-only 拉; 脏树拒绝, 不强拉不覆盖."""
        st = _git(self.repo, "status", "--porcelain")
        if st.stdout.strip():
            return {"pulled": False, "reason": "dirty_worktree_blocked"}
        r = _git(self.repo, "pull", "-q", "--ff-only",
                 self.remote, self.branch)
        return {"pulled": r.returncode == 0,
                "reason": "ff_only" if r.returncode == 0 else "pull_failed"}


def _stats(samples_ms):
    s = sorted(samples_ms)
    return {"n": len(s), "median_ms": round(statistics.median(s), 3),
            "p95_ms": round(s[min(len(s) - 1, int(len(s) * 0.95))], 3),
            "max_ms": round(s[-1], 3)}


def _write_letter(dirpath, lid, title="【回执】probe", switch="回执",
                  body="x", letter_id=None):
    os.makedirs(dirpath, exist_ok=True)
    path = os.path.join(dirpath, lid + ".json")
    with open(path, "w") as f:
        json.dump({"id": letter_id or lid, "from_member": "liudi",
                   "to": "commander", "title": title, "body": body,
                   "switch_word": switch,
                   "ts_bj": "2026-12-20T23:55:00+08:00"},
                  f, ensure_ascii=False)
    return path


def _init_world(td):
    """bare 远端 + peer 写仓 + watcher 读仓 (本地模拟, 非 GitHub)."""
    bare = os.path.join(td, "remote.git")
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", bare],
                   check=True)
    clones = {}
    for name in ("peer", "watcher"):
        path = os.path.join(td, name)
        subprocess.run(["git", "clone", "-q", bare, path], check=True)
        _git(path, "config", "user.email", "probe@example.invalid")
        _git(path, "config", "user.name", "probe")
        clones[name] = path
    day = os.path.join(clones["peer"], "mesh", "events", "2026", "12", "20")
    os.makedirs(day)
    _write_letter(day, "LIUDI202612200001", title="【心跳】基线", switch="")
    _git(clones["peer"], "add", "-A")
    _git(clones["peer"], "commit", "-qm", "baseline")
    _git(clones["peer"], "push", "-q", "origin", "main")
    _git(clones["watcher"], "pull", "-q", "--ff-only", "origin", "main")
    return bare, clones["peer"], clones["watcher"]


def _peer_push(peer, lid, **kw):
    day = os.path.join(peer, "mesh", "events", "2026", "12", "20")
    _write_letter(day, lid, **kw)
    _git(peer, "add", "-A")
    _git(peer, "commit", "-qm", lid)
    _git(peer, "push", "-q", "origin", "main")


def measure(trials=10):
    """同机模拟: peer 推信 -> watcher ls-remote+fetch+diff 探测延迟;
    另测无变化轻探成本. 不是 GitHub 跨网数."""
    detect, idle = [], []
    with tempfile.TemporaryDirectory() as td:
        _bare, peer, watcher = _init_world(td)
        t = FetchTrigger(watcher, state_path=os.path.join(td, "state.json"))
        assert t.poll_once(baseline=True)["status"] == "baseline"
        for i in range(trials):
            lid = f"LIUDI20261221{i:04d}"
            _peer_push(peer, lid)
            t0 = time.perf_counter()
            out = t.poll_once()
            detect.append((time.perf_counter() - t0) * 1000)
            assert out["wake_after_pull"] == [("wake", lid)], out
            assert t.pull_if_clean()["pulled"]
        for _ in range(trials):
            t0 = time.perf_counter()
            out = t.poll_once()
            idle.append((time.perf_counter() - t0) * 1000)
            assert out["status"] == "unchanged"
        stats = dict(t.stats)
    return {"detect_latency": _stats(detect),
            "idle_probe_cost": _stats(idle),
            "stats": stats,
            "mode": "local_bare_remote_simulation_same_host",
            "polling_model": {"current_interval_s": 120,
                "expected_delay_s": 60, "worst_delay_s": 120,
                "note": "模型值非实测; 探询间隔加密的 GitHub 限流成本未测, "
                        "真实时需 webhook/门铃 (F3)"},
            "realtime_claim": False}


def verdict(m):
    # 预算口径: 图纸送达<10s, 探测段占 <5s, 余量留 pull+v3 唤醒
    ok = (m["detect_latency"]["p95_ms"] < 5000
          and m["stats"]["fetch_skipped_unchanged"] >= m["idle_probe_cost"]["n"])
    return ("ok_fetch_trigger_probe_polling_fallback"
            if ok and not m["realtime_claim"] else "fail")


if __name__ == "__main__":
    m = measure()
    print(json.dumps({"measure": m, "verdict": verdict(m)},
                     ensure_ascii=False, indent=1))
