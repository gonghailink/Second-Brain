#!/usr/bin/env python3
"""EU FSD Actions 出口采集器 — batch468 (承 batch417 入口核验).

合法门②: 官方公开文件 (data.europa.eu 目录, public/daily/COM_REUSE)
换 GitHub Actions 网络出口验证. 不绕墙纪律写死:
  - 文件 URL 运行时从官方目录 API 的 download_url 取, token 不硬编码、
    不入日志/manifest (一律 redact), 不新开任何凭证.
  - 诚实 UA 自报身份, 不伪造浏览器, 不带 cookie, 不解验证码.
  - 遇 401/403/307 自环/sorry 墙 = 如实判 blocked_wall 退出,
    不换 UA 重试、不换入口硬闯 (入口选择只按目录分发优先级).
  - Official Journal 为 authentic, FSF 文件可滞后, 行带 vintage 标签.
  - 与 OFAC/UN 三方来源分标去重、永不覆盖 (batch417 标签承用).

退出码: 0 成功落架 / 2 文件面被墙 (探针结论, 非程序错误) /
        3 目录面失败 / 4 文件校验或解析失败.
"""
import argparse
import gzip
import hashlib
import json
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

REGISTRY_ID = "eu-sanctions"
CALIBRE = "EU金融制裁合并名单(FSF/DG FISMA);OJ为authentic,文件可滞后"
CONFLICT_LABEL = "eu-fsd-vs-ofac-un:三方来源分标去重,永不覆盖"
DO_NOT_MERGE_WITH = ["ofac", "un-sc-sanctions"]
CATALOGUE_URL = (
    "https://data.europa.eu/api/hub/search/datasets/"
    "consolidated-list-of-persons-groups-and-entities-subject-to-eu-financial-sanctions"
)
UA = "NexusPrime/1.0 (official-data collection; EU FSD public file)"
MAX_BYTES = 200_000_000
MIN_ENTITIES = 100
WALL_MARKERS = ("sorry", "robot", "captcha", "access denied", "rps")


def redact(text):
    return re.sub(r"token=[^&\s\"']+", "token=<public>", str(text))


def row_labels(generation_date):
    return {
        "registry_id": REGISTRY_ID,
        "calibre": CALIBRE,
        "conflict_label": CONFLICT_LABEL,
        "do_not_merge_with": DO_NOT_MERGE_WITH,
        "source_vintage": generation_date,
    }


def select_distribution(payload):
    """按目录分发优先级选 XML 1.1; 只认官方目录给的 download_url."""
    dists = payload.get("result", {}).get("distributions", [])
    candidates = []
    for d in dists:
        fmt = (d.get("format") or {}).get("id")
        title = d.get("title") or {}
        title_en = title.get("en") if isinstance(title, dict) else title
        urls = d.get("download_url") or []
        for url in urls:
            if fmt == "XML" and "xmlFullSanctionsList" in url:
                score = 2 if "_1_1" in url else 1
                candidates.append((score, {
                    "url": url,
                    "title_en": title_en,
                    "format": fmt,
                    "licence": (d.get("license") or {}).get("id"),
                }))
    if not candidates:
        return None
    candidates.sort(key=lambda c: c[0], reverse=True)
    return candidates[0][1]


class BlockedWall(Exception):
    pass


class _RedirectRecorder(urllib.request.HTTPRedirectHandler):
    def __init__(self):
        self.chain = []

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        self.chain.append({"status": code, "location": redact(newurl)})
        if len(self.chain) > 5 or newurl == req.full_url:
            raise BlockedWall(f"redirect loop/limit at {code} -> {redact(newurl)}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, timeout=60, max_bytes=MAX_BYTES):
    recorder = _RedirectRecorder()
    opener = urllib.request.build_opener(recorder)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with opener.open(req, timeout=timeout) as r:
            body = r.read(max_bytes + 1)
            return {
                "status": r.status,
                "content_type": r.headers.get_content_type(),
                "final_url": redact(r.geturl()),
                "redirect_chain": recorder.chain,
                "body": body,
            }
    except BlockedWall as e:
        return {"status": None, "outcome": "blocked_wall",
                "error": redact(e), "redirect_chain": recorder.chain}
    except urllib.error.HTTPError as e:
        outcome = "blocked_wall" if e.code in (401, 403, 307, 308) else "http_error"
        return {"status": e.code, "outcome": outcome,
                "error": f"HTTP {e.code} {e.reason}",
                "redirect_chain": recorder.chain}
    except Exception as e:
        return {"status": None, "outcome": "http_error",
                "error": redact(f"{type(e).__name__}: {e}"),
                "redirect_chain": recorder.chain}


def classify_body(status, content_type, body_head):
    """200 也可能是墙页 HTML; XML 文件面须以 XML 形态为准."""
    text = body_head[:4096].decode("utf-8", "ignore").lower()
    if status in (401, 403, 307, 308):
        return "blocked_wall"
    if status not in (200, 206):
        return "http_error"
    if "<sanctionentity" in text or text.lstrip().startswith("<?xml"):
        return "ok"
    if any(m in text for m in WALL_MARKERS):
        return "blocked_wall"
    return "http_error"


def parse_rows(data):
    root = ET.fromstring(data)
    for el in root.iter():
        if "}" in el.tag:
            el.tag = el.tag.split("}", 1)[1]
    generation_date = root.get("generationDate")
    labels = row_labels(generation_date)
    rows = []
    by_type = {}
    for e in root.findall(".//sanctionEntity"):
        st = e.find("subjectType")
        code = st.get("code") if st is not None else "unknown"
        by_type[code] = by_type.get(code, 0) + 1
        names = []
        for na in e.findall("nameAlias"):
            whole = na.get("wholeName")
            if whole:
                names.append(whole)
        programmes = []
        for reg in e.findall("regulation"):
            prog = reg.get("programme")
            if prog:
                programmes.append(prog)
        row = {
            "entity_attrs": dict(e.attrib),
            "subject_type": code,
            "names": names[:8],
            "programmes": sorted(set(programmes)),
        }
        row.update(labels)
        rows.append(row)
    return generation_date, by_type, rows


def run(out_dir, catalogue_payload=None, xml_bytes=None):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    manifest = {
        "registry_id": REGISTRY_ID,
        "calibre": CALIBRE,
        "conflict_label": CONFLICT_LABEL,
        "do_not_merge_with": DO_NOT_MERGE_WITH,
        "ran_at_utc": datetime.now(timezone.utc).isoformat(),
        "catalogue_url": CATALOGUE_URL,
        "exit_route": "github-actions-probe",
    }

    if catalogue_payload is None:
        cat = fetch(CATALOGUE_URL, timeout=30, max_bytes=5_000_000)
        manifest["catalogue_status"] = cat.get("status")
        if cat.get("status") != 200 or not cat.get("body"):
            manifest["outcome"] = "catalogue_failed"
            manifest["error"] = cat.get("error")
            _write_manifest(out, manifest)
            return 3, manifest
        catalogue_payload = json.loads(cat["body"])
    else:
        manifest["catalogue_status"] = "offline-fixture"

    dist = select_distribution(catalogue_payload)
    if dist is None:
        manifest["outcome"] = "catalogue_failed"
        manifest["error"] = "no XML distribution in catalogue"
        _write_manifest(out, manifest)
        return 3, manifest
    manifest["distribution"] = {
        "title_en": dist["title_en"],
        "format": dist["format"],
        "licence": dist["licence"],
        "url": redact(dist["url"]),
    }

    if xml_bytes is None:
        got = fetch(dist["url"], timeout=120)
        manifest["file_status"] = got.get("status")
        manifest["file_content_type"] = got.get("content_type")
        manifest["redirect_chain"] = got.get("redirect_chain", [])
        body = got.get("body") or b""
        outcome = got.get("outcome") or classify_body(
            got.get("status"), got.get("content_type"), body)
        if outcome != "ok":
            manifest["outcome"] = outcome
            manifest["error"] = got.get("error")
            _write_manifest(out, manifest)
            return (2 if outcome == "blocked_wall" else 4), manifest
        xml_bytes = body
    else:
        manifest["file_status"] = "offline-fixture"

    if len(xml_bytes) > MAX_BYTES:
        manifest["outcome"] = "validation_failed"
        manifest["error"] = f"file exceeds cap {MAX_BYTES}B"
        _write_manifest(out, manifest)
        return 4, manifest

    try:
        generation_date, by_type, rows = parse_rows(xml_bytes)
    except ET.ParseError as e:
        manifest["outcome"] = "validation_failed"
        manifest["error"] = redact(e)
        _write_manifest(out, manifest)
        return 4, manifest

    if len(rows) < MIN_ENTITIES:
        manifest["outcome"] = "validation_failed"
        manifest["error"] = f"entity count {len(rows)} below sanity floor {MIN_ENTITIES}"
        _write_manifest(out, manifest)
        return 4, manifest

    shelf = out / "eu-fsd.jsonl.gz"
    with gzip.open(shelf, "wt", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    manifest.update({
        "outcome": "ok",
        "generation_date": generation_date,
        "entity_total": len(rows),
        "by_subject_type": by_type,
        "xml_bytes": len(xml_bytes),
        "xml_sha256": hashlib.sha256(xml_bytes).hexdigest(),
        "shelf_file": shelf.name,
        "shelf_bytes": shelf.stat().st_size,
        "shelf_sha256": hashlib.sha256(shelf.read_bytes()).hexdigest(),
    })
    _write_manifest(out, manifest)
    return 0, manifest


def _write_manifest(out, manifest):
    (out / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="eu-fsd-out")
    args = ap.parse_args(argv)
    code, manifest = run(args.out)
    print(json.dumps({k: manifest.get(k) for k in (
        "outcome", "catalogue_status", "file_status", "entity_total",
        "generation_date", "error")}, ensure_ascii=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
