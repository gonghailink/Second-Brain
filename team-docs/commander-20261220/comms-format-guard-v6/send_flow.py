#!/usr/bin/env python3
"""发信流程样机 v5（batch1645，承 batch1633 v4 27/27）。

v5 指挥官裁定落地：取号 max+1 不回填空档（LIUDI095 教训，空档=
team-docs 形态发过的历史号）+ team-docs 占用枚举（本地回执 md 首行
标题自报号、origin 同口径 git show 首行核；正文引用号不占）。
allocate/suggested/本地 recheck/origin 核全走同一 max+1 口径。

v3 待补项落地：取号前 fetch。v3 allocate 只查本地，origin 已占的号
取号时不知，靠 write 前 fetch_recheck 拦下再改号重跑。v4 在 execute
且模板无 id 时先 prefetch origin，按本地∪origin 并集取号，一次取对；
write 前 fetch_recheck 保留（第二次 fetch，防 prefetch 后对方刚推的
竞态），核不过仍不落账本。dry-run 不 fetch、本地取号口径不变；
模板带 id 不 prefetch，只走 recheck 一次 fetch。

v2 待补项落地：推仓前 fetch origin 二次核。v2 的 recheck 只查本地账本，
对方刚推、本地未拉的同号要等 push 被拒才知道，且信已落本地账本成孤件。
v3 在 write 之前加 fetch_recheck 一闸，核不过不落账本、不推仓：

  send_flow.py send --template draft.json --ledger <mesh/events> --repo <账本仓根>
                    [--prefix CMD|LIUDI] [--remote origin] [--branch main] [--execute]

流水（每步留痕 stages）：
0. prefetch       execute 且模板无 id 时先 fetch origin 枚举账本子树
                  （fail-closed：fetch 失败取号前即拦，不裸取号）。
1. allocate       模板无 id 时按本地∪origin∪team-docs 并集 max+1 取号
                  （不回填空档，变体/team-docs 标题号同占）；
                  dry-run 只查本地；有 id 二次核。
2. stamp          模板无 ts_bj 时盖北京时间。
3. stage          草稿只写暂存区，不进账本目录。
4. check          comms_format_guard.validate 全量校验；拦下即停。
5. recheck        本地占用再查（防取号到推仓之间本地先占）。
6. fetch_recheck  再次 git fetch origin（防 prefetch 后竞态） → ls-tree origin/<branch> 账本子树 →
                  同号/变体占用核 + origin 是否本地祖先核（origin 领先即
                  先拉后发，免写完才被 push 拒）。fetch 失败 fail-closed：
                  核不了就不发，绝不裸推。占用时回 suggested_id
                  （本地∪origin∪team-docs 并集 max+1），改号重跑。
7. write          过全部闸且 --execute 才独占创建（open 'x'）落账本。
8. push           只 add 本信一文件 commit+push；失败如实报，不冒充已发。
默认 dry-run：不 fetch、不写账本、不推仓，只报 would_push。
凭证只扫形态不碰值；本脚本不读任何凭证，fetch 走仓既有 remote 配置。
"""
import argparse
import inspect
import json
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comms_format_guard import (HEADING_ID_RE, VARIANT_RE, max_plus_one,  # noqa: E402
                                next_number, occupied, validate)

BJ = timezone(timedelta(hours=8))
ID_RE = re.compile(r"^(CMD|LIUDI)(\d{8})(\d{4})$")


def git_pusher(repo, rel_path, letter_id):
    """只推本信一文件；任一步失败抛错，由调用方如实报。"""
    for cmd in (
        ["git", "-C", str(repo), "add", "--", rel_path],
        ["git", "-C", str(repo), "commit", "-q", "-m", f"{letter_id} via send_flow guard"],
        ["git", "-C", str(repo), "push", "-q"],
    ):
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if r.returncode != 0:
            raise RuntimeError(f"{' '.join(cmd[3:5])} failed: {r.stderr.strip()[:300]}")
    head = subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"],
                          capture_output=True, text=True, timeout=30)
    return head.stdout.strip()


def _git(repo, *args, timeout=120):
    r = subprocess.run(["git", "-C", str(repo), *args],
                       capture_output=True, text=True, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args[:2])} failed: {r.stderr.strip()[:300]}")
    return r.stdout


def git_fetcher(repo, ledger_rel, remote="origin", branch="main",
                team_docs_rel="team-docs"):
    """fetch origin 后枚举 origin/<branch> 账本+team-docs 子树，并核祖先。

    只 fetch（更新 remote-tracking ref），不 pull、不改工作树、不写账本。
    team-docs 回执 md 逐件 git show 取首行标题自报号（LIUDI095 形态），
    只核 liudi-*/commander-* 回执目录，证据仓等大目录不扫。任一步
    失败抛 RuntimeError，调用方 fail-closed 拦下。
    """
    _git(repo, "fetch", "-q", remote)
    ref = f"{remote}/{branch}"
    paths = [ledger_rel] + ([team_docs_rel] if team_docs_rel else [])
    names = [ln for ln in _git(repo, "ls-tree", "-r", "--name-only", ref,
                                "--", *paths).splitlines() if ln.strip()]
    headings = []
    if team_docs_rel:
        for name in names:
            parts = Path(name).parts
            if name.endswith(".md") and len(parts) > 2 and \
                    (parts[1].startswith("liudi-") or
                     parts[1].startswith("commander-")):
                blob = _git(repo, "show", f"{ref}:{name}")
                for line in blob.splitlines():
                    if line.strip():
                        if HEADING_ID_RE.match(line.strip()):
                            headings.append(line.strip())
                        break
    origin_head = _git(repo, "rev-parse", "--short", ref).strip()
    anc = subprocess.run(["git", "-C", str(repo), "merge-base", "--is-ancestor",
                          ref, "HEAD"], capture_output=True, text=True, timeout=30)
    if anc.returncode not in (0, 1):
        raise RuntimeError(f"merge-base failed: {anc.stderr.strip()[:300]}")
    return {"names": names, "headings": headings,
            "origin_head": origin_head,
            "origin_is_ancestor": anc.returncode == 0}


def origin_occupied(names, headings=()):
    """origin 树清单 → {(prefix, date8, seq): [basename]}，变体同占。

    mesh json 与 team-docs 文件名同占；headings 为 team-docs 回执 md
    首行标题行清单，自报号同占（LIUDI095），正文引用号不在此列。
    """
    occ = {}
    for name in names:
        stem = Path(name).stem
        m = VARIANT_RE.match(stem)
        if m and (name.endswith(".json") or name.endswith(".md")):
            occ.setdefault((m.group(1), m.group(2), int(m.group(3))),
                           []).append(Path(name).name)
    for line in headings or ():
        m = HEADING_ID_RE.match(str(line).strip())
        if m:
            occ.setdefault((m.group(1), m.group(2), int(m.group(3))),
                           []).append("team-docs-heading")
    return occ


def suggested_next(prefix, date8, *occ_maps):
    """指挥官裁定：max+1 不回填空档（与 guard.next_number 同口径）。"""
    return max_plus_one(prefix, date8, *occ_maps)


def _normalize_fetched(fetched):
    if isinstance(fetched, dict):
        return (fetched.get("names", []), fetched.get("origin_head", ""),
                fetched.get("origin_is_ancestor", True),
                fetched.get("headings", []))
    return list(fetched), "", True, []


def send_letter(template, ledger, repo=None, staging=None, execute=False,
                pusher=None, fetcher=None, now=None, prefix=None,
                remote="origin", branch="main", team_docs=None):
    """跑完整流水，返回 {verdict, id, stages, errors, ...}。不抛业务错。

    execute 时必须能做 fetch 二次核：给 repo（走 git_fetcher）或注入
    fetcher(repo, ledger_rel) -> names 清单 / {names, origin_head,
    origin_is_ancestor}。两者皆无则 fail-closed 拦下，不裸推。
    """
    now = now or datetime.now(BJ)
    ledger = Path(ledger)
    letter = dict(template)
    stages = []

    # 0 prefetch 取号前 fetch origin（execute 且模板无 id 才做；fail-closed）
    ledger_rel = None
    ledger_outside = False
    if repo is not None:
        try:
            ledger_rel = str(ledger.resolve().relative_to(Path(repo).resolve()))
        except ValueError:
            ledger_outside = True
    # team-docs 占用枚举：显式给 > repo/team-docs > ledger 上两级/team-docs
    if team_docs is None:
        for cand in ([Path(repo) / "team-docs"] if repo else []) + \
                [ledger.resolve().parent.parent / "team-docs"]:
            if cand.exists():
                team_docs = cand
                break
    team_docs_rel = None
    if team_docs is not None and repo is not None:
        try:
            team_docs_rel = str(Path(team_docs).resolve()
                                .relative_to(Path(repo).resolve()))
        except ValueError:
            team_docs_rel = None
    elif repo is not None:
        team_docs_rel = "team-docs"
    if fetcher is not None:
        # 注入 fetcher 兼容旧两参签名；三参版多收 team_docs_rel
        if len(inspect.signature(fetcher).parameters) >= 3:
            fetch_fn = lambda r, rel: fetcher(r, rel, team_docs_rel)  # noqa: E731
        else:
            fetch_fn = fetcher
    else:
        fetch_fn = lambda r, rel: git_fetcher(  # noqa: E731
            r, rel, remote, branch, team_docs_rel)
    prefetch_occ = None
    if execute and not letter.get("id") and (fetcher is not None or repo is not None) \
            and not (ledger_outside and fetcher is None):
        try:
            names0, head0, anc0, headings0 = _normalize_fetched(fetch_fn(repo, ledger_rel))
        except Exception as e:  # 核不了就不取号
            stages.append(f"prefetch:failed {e}")
            return {"verdict": "blocked", "id": None, "stages": stages,
                    "errors": ["FETCH_ORIGIN_FAILED"],
                    "fetch_error": str(e)[:300]}
        prefetch_occ = origin_occupied(names0, headings0)
        stages.append(f"prefetch:origin={head0 or '?'} names={len(names0)} "
                      f"ancestor={anc0}")

    # 1 allocate（prefetch 过则本地∪origin 并集取号；否则本地口径）
    if not letter.get("id"):
        pfx = prefix or ("CMD" if letter.get("from_member") == "commander" else "LIUDI")
        if prefetch_occ is not None:
            letter["id"] = suggested_next(pfx, now.strftime("%Y%m%d"),
                                          occupied(ledger, team_docs),
                                          prefetch_occ)
            stages.append(f"allocate:{letter['id']} (local+origin union)")
        else:
            letter["id"] = next_number(pfx, now.strftime("%Y%m%d"), ledger,
                                       team_docs)
            stages.append(f"allocate:{letter['id']}")
    else:
        stages.append(f"allocate:template-id {letter['id']}")

    # 2 stamp
    if not letter.get("ts_bj"):
        letter["ts_bj"] = now.strftime("%Y-%m-%dT%H:%M:%S+08:00")
        stages.append("stamp:ts_bj")

    # 3 stage（暂存，绝不先写账本）
    staging = Path(staging) if staging else Path(__file__).resolve().parent / "staging"
    staging.mkdir(parents=True, exist_ok=True)
    draft = staging / f"{letter['id']}.draft.json"
    draft.write_text(json.dumps(letter, ensure_ascii=False, indent=1), encoding="utf-8")
    stages.append(f"stage:{draft.name}")

    # 4 check 过闸才继续
    errors = validate(letter, ledger=ledger, now=now, team_docs=team_docs)
    stages.append("check:" + ("pass" if not errors else "blocked " + ",".join(errors)))
    if errors:
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": errors, "draft": str(draft)}

    day = now.strftime("%Y/%m/%d")
    target = ledger / day / f"{letter['id']}.json"

    if not execute:
        stages.append("dry-run:no fetch, no ledger write, no push")
        return {"verdict": "pass_dry_run", "id": letter["id"], "stages": stages,
                "errors": [], "would_push": str(target), "draft": str(draft)}

    m = ID_RE.match(letter["id"])
    key = (m.group(1), m.group(2), int(m.group(3)))

    # 5 recheck 本地占用
    local_occ = occupied(ledger, team_docs)
    hits = local_occ.get(key, [])
    stages.append("recheck:" + ("free" if not hits else f"occupied {hits}"))
    if hits:
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": ["SEQ_OCCUPIED_AT_PUSH"], "draft": str(draft),
                "suggested_id": suggested_next(key[0], key[1], local_occ)}

    # 6 fetch_recheck 推仓前 fetch origin 二次核（write 之前，fail-closed）
    if fetcher is None and repo is None:
        stages.append("fetch_recheck:unconfigured, refuse bare push")
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": ["FETCH_ORIGIN_UNCONFIGURED"], "draft": str(draft)}
    if ledger_outside and fetcher is None:
        stages.append("fetch_recheck:ledger outside repo")
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": ["LEDGER_OUTSIDE_REPO"], "draft": str(draft)}
    try:
        fetched = fetch_fn(repo, ledger_rel)
    except Exception as e:  # 核不了就不发
        stages.append(f"fetch_recheck:failed {e}")
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": ["FETCH_ORIGIN_FAILED"], "draft": str(draft),
                "fetch_error": str(e)[:300]}
    names, origin_head, is_ancestor, headings = _normalize_fetched(fetched)
    origin_occ = origin_occupied(names, headings)
    origin_hits = origin_occ.get(key, [])
    fetch_errors = []
    if origin_hits:
        fetch_errors.append("OVERWRITE_SENT_LETTER_ON_ORIGIN"
                            if f"{letter['id']}.json" in origin_hits
                            else "SEQ_VARIANT_OCCUPIED_ON_ORIGIN")
    if not is_ancestor:
        fetch_errors.append("ORIGIN_AHEAD_PULL_FIRST")
    stages.append("fetch_recheck:" + (
        f"free origin={origin_head or '?'} names={len(names)}" if not fetch_errors
        else f"blocked {','.join(fetch_errors)} hits={origin_hits}"))
    if fetch_errors:
        result = {"verdict": "blocked", "id": letter["id"], "stages": stages,
                  "errors": fetch_errors, "draft": str(draft),
                  "origin_head": origin_head}
        if origin_hits:
            result["suggested_id"] = suggested_next(key[0], key[1],
                                                    local_occ, origin_occ)
        return result

    # 7 write 独占创建，已发物理不可覆盖
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        with open(target, "x", encoding="utf-8") as f:
            f.write(json.dumps(letter, ensure_ascii=False, indent=1))
    except FileExistsError:
        stages.append("write:exists, abort")
        return {"verdict": "blocked", "id": letter["id"], "stages": stages,
                "errors": ["OVERWRITE_SENT_LETTER"], "draft": str(draft)}
    stages.append(f"write:{target.name}")

    # 8 push 只推本信
    push = pusher or (lambda p: git_pusher(repo, str(p.relative_to(repo)), letter["id"]))
    try:
        head = push(target)
    except Exception as e:  # 推仓失败如实报，信已落本地账本待人工处置
        stages.append(f"push:failed {e}")
        return {"verdict": "push_failed", "id": letter["id"], "stages": stages,
                "errors": [str(e)], "path": str(target)}
    stages.append(f"push:{head}")
    return {"verdict": "sent", "id": letter["id"], "stages": stages,
            "errors": [], "path": str(target), "head": head,
            "origin_head": origin_head}


def main(argv=None):
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("send")
    s.add_argument("--template", required=True)
    s.add_argument("--ledger", required=True, help="mesh/events 目录")
    s.add_argument("--repo", help="账本仓根（--execute 时必填，fetch 二次核靠它）")
    s.add_argument("--staging")
    s.add_argument("--team-docs", help="team-docs 目录（占用枚举；默认 repo/team-docs）")
    s.add_argument("--prefix", choices=["CMD", "LIUDI"])
    s.add_argument("--remote", default="origin")
    s.add_argument("--branch", default="main")
    s.add_argument("--execute", action="store_true", help="真写账本并推仓；默认 dry-run")
    args = ap.parse_args(argv)
    if args.execute and not args.repo:
        print(json.dumps({"verdict": "blocked", "errors": ["REPO_REQUIRED_FOR_EXECUTE"]},
                         ensure_ascii=False))
        return 1
    template = json.loads(Path(args.template).read_text(encoding="utf-8"))
    result = send_letter(template, ledger=args.ledger, repo=args.repo,
                         staging=args.staging, execute=args.execute,
                         prefix=args.prefix, remote=args.remote, branch=args.branch,
                         team_docs=args.team_docs)
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0 if result["verdict"] in ("pass_dry_run", "sent") else 1


if __name__ == "__main__":
    sys.exit(main())
