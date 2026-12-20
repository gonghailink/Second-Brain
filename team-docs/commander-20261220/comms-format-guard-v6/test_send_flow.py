import copy
import json
import subprocess
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from send_flow import git_fetcher, send_letter

BJ = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 20, 23, 56, tzinfo=BJ)
TEMPLATE = {
    "from_member": "commander", "to": "liudi",
    "title": "开工：发信流水取号前fetch两席同装",
    "body": "六弟，往后发信走 send_flow v5：取号 max+1 不回填、team-docs 占用枚举、过闸、write 前再 fetch 核，才落账本推仓。",
    "reply_to": "LIUDI202612200108",
    "evidence": "batch1645/comms-format-guard-v5", "ledger_hint": "asset",
    "switch_word": "开工", "slot": "D",
}
DAY_REL = "mesh/events/2026/12/20"


class SendFlowV5Test(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.ledger = root / "mesh" / "events"
        day = self.ledger / "2026" / "12" / "20"
        day.mkdir(parents=True)
        (day / "CMD202612200001.json").write_text("{}", encoding="utf-8")
        (day / "CMD20261220002.json").write_text("{}", encoding="utf-8")  # 变体占 2 号
        self.staging = root / "staging"
        self.pushes = []
        self.fetches = []

    def tearDown(self):
        self.tmp.cleanup()

    def pusher(self, path):
        self.pushes.append(path)
        return "deadbee"

    def fetcher_free(self, repo, rel):
        self.fetches.append((repo, rel))
        return {"names": [f"{DAY_REL}/CMD202612200001.json"],
                "origin_head": "abc1234", "origin_is_ancestor": True}

    def send(self, template=None, **kw):
        kw.setdefault("now", NOW)
        kw.setdefault("staging", self.staging)
        kw.setdefault("pusher", self.pusher)
        kw.setdefault("fetcher", self.fetcher_free)
        return send_letter(copy.deepcopy(template or TEMPLATE), self.ledger, **kw)

    def ledger_count(self):
        return len(list(self.ledger.rglob("*.json")))

    # ---- 承 v2 七例（execute 注入 fetcher_free）----
    def test_allocate_skips_sent_and_variant(self):
        r = self.send()
        self.assertEqual(r["id"], "CMD202612200003")
        self.assertEqual(r["verdict"], "pass_dry_run")

    def test_dry_run_writes_nothing_no_fetch_no_push(self):
        r = self.send()
        self.assertEqual(self.pushes, [])
        self.assertEqual(self.fetches, [])
        self.assertFalse(Path(r["would_push"]).exists())
        self.assertTrue(Path(r["draft"]).exists())

    def test_blocked_never_reaches_ledger_or_push(self):
        bad = dict(TEMPLATE, switch_word="心跳", title="心跳：三数齐验收过",
                   body="心跳，顺带销账闭环生效。")
        r = self.send(bad, execute=True)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("HEARTBEAT_CARRIES_SUBSTANCE", r["errors"])
        self.assertEqual(self.pushes, [])
        self.assertEqual(len(self.fetches), 1)  # v4 prefetch 在 check 前
        self.assertEqual(self.ledger_count(), 2)

    def test_execute_writes_once_and_pushes_once(self):
        r = self.send(execute=True)
        self.assertEqual(r["verdict"], "sent")
        self.assertEqual(r["head"], "deadbee")
        self.assertEqual(r["origin_head"], "abc1234")
        self.assertEqual(len(self.pushes), 1)
        self.assertEqual(len(self.fetches), 2)  # prefetch + fetch_recheck
        saved = json.loads(Path(r["path"]).read_text(encoding="utf-8"))
        self.assertEqual(saved["id"], "CMD202612200003")
        self.assertEqual(saved["ts_bj"], "2026-12-20T23:56:00+08:00")

    def test_template_id_overwrite_blocked_at_check(self):
        r = self.send(dict(TEMPLATE, id="CMD202612200001"), execute=True)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("OVERWRITE_SENT_LETTER", r["errors"])
        self.assertEqual(self.pushes, [])

    def test_push_failure_reported_not_sent(self):
        def boom(path):
            raise RuntimeError("push rejected")
        r = self.send(execute=True, pusher=boom)
        self.assertEqual(r["verdict"], "push_failed")
        self.assertTrue(Path(r["path"]).exists())

    def test_stages_trace_order(self):
        r = self.send(execute=True)
        heads = [s.split(":")[0] for s in r["stages"]]
        self.assertEqual(heads, ["prefetch", "allocate", "stamp", "stage",
                                 "check", "recheck", "fetch_recheck",
                                 "write", "push"])

    # ---- v3 fetch 二次核新例 ----
    def test_prefetch_allocate_skips_origin_exact_id_and_sends(self):
        # v3 此景取 0003 被 fetch_recheck 拦下改号；v4 取号前 fetch 一次取对
        def fetcher(repo, rel):
            return {"names": [f"{DAY_REL}/CMD202612200003.json"],
                    "origin_head": "def5678", "origin_is_ancestor": True}
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["id"], "CMD202612200004")
        self.assertEqual(r["verdict"], "sent")
        self.assertEqual(len(self.pushes), 1)
        self.assertEqual(self.ledger_count(), 3)

    def test_prefetch_allocate_skips_origin_variant_and_exact(self):
        def fetcher(repo, rel):
            return [f"{DAY_REL}/CMD20261220003.json",   # 变体占 3
                    f"{DAY_REL}/CMD202612200004.json"]  # origin 占 4
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["id"], "CMD202612200005")  # 本地∪origin 并集
        self.assertEqual(r["verdict"], "sent")
        self.assertEqual(len(self.pushes), 1)

    def test_fetch_failure_fail_closed(self):
        def fetcher(repo, rel):
            raise RuntimeError("git fetch failed: network unreachable")
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIsNone(r["id"])  # 取号前拦下，未取号
        self.assertEqual(r["errors"], ["FETCH_ORIGIN_FAILED"])
        self.assertEqual(self.pushes, [])
        self.assertEqual(self.ledger_count(), 2)

    def test_origin_ahead_blocks_pull_first(self):
        def fetcher(repo, rel):
            return {"names": [], "origin_head": "999aaaa",
                    "origin_is_ancestor": False}
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("ORIGIN_AHEAD_PULL_FIRST", r["errors"])
        self.assertEqual(self.pushes, [])
        self.assertEqual(self.ledger_count(), 2)

    def test_race_after_prefetch_caught_by_second_fetch(self):
        # prefetch 时 0003 空闲，write 前对方刚推 0003：第二次 fetch 须拦下
        calls = []
        def fetcher(repo, rel):
            calls.append(1)
            names = [] if len(calls) == 1 else [f"{DAY_REL}/CMD202612200003.json"]
            return {"names": names, "origin_head": "def5678",
                    "origin_is_ancestor": True}
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["id"], "CMD202612200003")
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("OVERWRITE_SENT_LETTER_ON_ORIGIN", r["errors"])
        self.assertEqual(r["suggested_id"], "CMD202612200004")
        self.assertEqual(self.pushes, [])
        self.assertEqual(self.ledger_count(), 2)

    def test_template_id_execute_fetches_once_recheck_only(self):
        r = self.send(dict(TEMPLATE, id="CMD202612200003"), execute=True)
        self.assertEqual(r["verdict"], "sent")
        self.assertEqual(len(self.fetches), 1)  # 带 id 不 prefetch

    def test_execute_without_repo_or_fetcher_refuses_bare_push(self):
        r = send_letter(copy.deepcopy(TEMPLATE), self.ledger, now=NOW,
                        staging=self.staging, pusher=self.pusher, execute=True)
        self.assertEqual(r["verdict"], "blocked")
        self.assertEqual(r["errors"], ["FETCH_ORIGIN_UNCONFIGURED"])
        self.assertEqual(self.pushes, [])
        self.assertEqual(self.ledger_count(), 2)

    def test_ledger_outside_repo_blocked_when_default_fetcher(self):
        other = Path(self.tmp.name) / "elsewhere"
        other.mkdir()
        r = send_letter(copy.deepcopy(TEMPLATE), self.ledger, repo=other,
                        now=NOW, staging=self.staging, pusher=self.pusher,
                        execute=True)
        self.assertEqual(r["verdict"], "blocked")
        self.assertEqual(r["errors"], ["LEDGER_OUTSIDE_REPO"])
        self.assertEqual(self.pushes, [])

    # ---- v5 max+1 不回填 + team-docs 占用新例 ----
    def test_allocate_max_plus_one_never_backfills_gap(self):
        # 本地只有 001+变体002，再放 010：旧语义回填 003，v5 取 011
        day = self.ledger / "2026" / "12" / "20"
        (day / "CMD202612200010.json").write_text("{}", encoding="utf-8")
        r = self.send()
        self.assertEqual(r["id"], "CMD202612200011")
        self.assertEqual(r["verdict"], "pass_dry_run")

    def test_allocate_counts_local_team_docs_heading(self):
        # team-docs 回执标题自报 020（mesh 无件）：取号 max+1=021 不撞历史
        td = Path(self.tmp.name) / "team-docs" / "commander-20261220"
        td.mkdir(parents=True)
        (td / "receipt.md").write_text(
            "# CMD202612200020 回执\n\n正文引用 CMD202612200099 不占。\n",
            encoding="utf-8")
        r = self.send()  # team_docs 由 ledger 上两级自动推断
        self.assertEqual(r["id"], "CMD202612200021")

    def test_prefetch_counts_origin_team_docs_heading(self):
        def fetcher(repo, rel, team_docs_rel):
            return {"names": [f"{DAY_REL}/CMD202612200001.json"],
                    "headings": ["# CMD202612200030 回执 · team-docs 形态"],
                    "origin_head": "abc1234", "origin_is_ancestor": True}
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["id"], "CMD202612200031")
        self.assertEqual(r["verdict"], "sent")

    def test_suggested_id_is_max_plus_one_not_gap(self):
        # 竞态拦下时 suggested 同走 max+1：origin 有 010 空档 003 也不回填
        calls = []
        def fetcher(repo, rel):
            calls.append(1)
            names = [] if len(calls) == 1 else [
                f"{DAY_REL}/CMD202612200003.json",
                f"{DAY_REL}/CMD202612200010.json"]
            return {"names": names, "origin_head": "def5678",
                    "origin_is_ancestor": True}
        r = self.send(execute=True, fetcher=fetcher)
        self.assertEqual(r["verdict"], "blocked")
        self.assertEqual(r["suggested_id"], "CMD202612200011")

    def test_template_id_in_team_docs_blocked_at_check(self):
        td = Path(self.tmp.name) / "team-docs"
        td.mkdir()
        (td / "receipt.md").write_text("# CMD202612200003 回执\n", encoding="utf-8")
        r = self.send(dict(TEMPLATE, id="CMD202612200003"), execute=True)
        self.assertEqual(r["verdict"], "blocked")
        self.assertIn("SEQ_VARIANT_OCCUPIED", r["errors"])
        self.assertEqual(self.pushes, [])


def _git(cwd, *args):
    subprocess.run(["git", "-C", str(cwd), *args], check=True,
                   capture_output=True, text=True, timeout=60)


class GitFetcherIntegrationTest(unittest.TestCase):
    """真 git：裸 origin + 本地克隆落后对方一封同号信，fetch 核须拦下。"""

    def test_peer_pushed_same_seq_caught_by_real_fetch(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            bare = root / "origin.git"
            subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(bare)],
                           check=True, capture_output=True, timeout=60)
            seed = root / "seed"
            subprocess.run(["git", "clone", "-q", str(bare), str(seed)],
                           check=True, capture_output=True, timeout=60)
            for repo in (seed,):
                _git(repo, "config", "user.email", "t@example.invalid")
                _git(repo, "config", "user.name", "t")
            day = seed / "mesh" / "events" / "2026" / "12" / "20"
            day.mkdir(parents=True)
            (day / "CMD202612200001.json").write_text("{}", encoding="utf-8")
            (day / "CMD20261220002.json").write_text("{}", encoding="utf-8")
            _git(seed, "add", "-A")
            _git(seed, "commit", "-q", "-m", "seed")
            _git(seed, "push", "-q", "origin", "main")

            local = root / "local"
            subprocess.run(["git", "clone", "-q", str(bare), str(local)],
                           check=True, capture_output=True, timeout=60)
            _git(local, "config", "user.email", "t@example.invalid")
            _git(local, "config", "user.name", "t")

            # 对方（seed）先推 0003，本地未拉——v2 要等 push 被拒才知道
            (day / "CMD202612200003.json").write_text("{}", encoding="utf-8")
            _git(seed, "add", "-A")
            _git(seed, "commit", "-q", "-m", "peer 0003")
            _git(seed, "push", "-q", "origin", "main")

            pushes = []
            r = send_letter(copy.deepcopy(TEMPLATE), local / "mesh" / "events",
                            repo=local, staging=root / "staging", now=NOW,
                            pusher=lambda p: pushes.append(p) or "x",
                            execute=True)  # fetcher 默认真 git_fetcher
            # v4 取号前 fetch：并集取号直接跳过对方 0003 取 0004，
            # 只剩 origin 领先一闸拦下（先拉后发），无同号冲突、无孤件
            self.assertEqual(r["id"], "CMD202612200004")
            self.assertEqual(r["verdict"], "blocked")
            self.assertEqual(r["errors"], ["ORIGIN_AHEAD_PULL_FIRST"])
            self.assertEqual(pushes, [])
            self.assertFalse((local / "mesh/events/2026/12/20"
                              / "CMD202612200004.json").exists())

            # 拉平后无 id 重跑：prefetch 并集取 0004，fetch 核过 sent
            _git(local, "pull", "-q")
            r2 = send_letter(copy.deepcopy(TEMPLATE),
                             local / "mesh" / "events", repo=local,
                             staging=root / "staging", now=NOW,
                             pusher=lambda p: "cafef00d", execute=True)
            self.assertEqual(r2["id"], "CMD202612200004")
            self.assertEqual(r2["verdict"], "sent")
            fetched = git_fetcher(local, "mesh/events")
            self.assertTrue(fetched["origin_is_ancestor"])
            self.assertEqual(len(fetched["names"]), 3)

            # v5 真 git：对方 team-docs 回执标题自报 010 推 origin，
            # 本地拉平后取号须 max+1=011（空档 005-009 不回填）
            td = seed / "team-docs" / "commander-20261220"
            td.mkdir(parents=True)
            (td / "receipt.md").write_text("# CMD202612200010 回执\n",
                                           encoding="utf-8")
            _git(seed, "add", "-A")
            _git(seed, "commit", "-q", "-m", "team-docs 0010")
            _git(seed, "push", "-q", "origin", "main")
            _git(local, "pull", "-q")
            r3 = send_letter(copy.deepcopy(TEMPLATE),
                             local / "mesh" / "events", repo=local,
                             staging=root / "staging", now=NOW,
                             pusher=lambda p: "beef001", execute=True)
            self.assertEqual(r3["id"], "CMD202612200011")
            self.assertEqual(r3["verdict"], "sent")


if __name__ == "__main__":
    unittest.main()
