#!/usr/bin/env python3
"""客服类目补丁判定: 骨架10类目/7硬门 vs 本体5话题缺口 + 本地副本补丁生成.

定版 (James 2026-12-14): 客服只分诊、不终裁钱与处罚; 钱/退款/处罚/承诺/
隐私/凭证/法律 7 硬门只出草稿升级, 客服永不终裁; 凭证值永不索要.
本体 src/lib/membership-customer-service-face-core.ts 现 5 话题,
needs_human_review 只标 refund/appeal. 本脚本不改本体: 只判定缺口,
并在 wiki/service-cats-patch-work/ 生成补丁副本 (10 话题/7 硬门标人工复核)
供指挥官裁后唯一操作人应用. sellable=0, price=null, purchasable=false 不变.
"""
import hashlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from customer_service import CATEGORIES, HARD_GATE, SWITCH_DEFAULT, triage

WIKI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BODY = os.path.expanduser("~/workspace/sb434/src/lib/membership-customer-service-face-core.ts")
WORK = os.path.join(WIKI, "service-cats-patch-work")

# 骨架类目 -> 本体话题映射 (None=本体无独立话题, 现落 other 且不标人工复核)
BODY_MAP = {
    "usage": None, "bug": None, "account": "account",
    "money": None, "refund": "refund", "punishment": "appeal",
    "commitment": None, "privacy": None, "credential": None, "legal": None,
}
# 补丁后话题表: 骨架10类目全独立话题, 7硬门 needs_human_review=true
PATCH_TOPICS = [
    ("usage", "使用方法", False), ("bug", "故障报告", False),
    ("account", "账号问题", False), ("money", "钱/收费", True),
    ("refund", "退款", True), ("punishment", "处罚/申诉", True),
    ("commitment", "对外承诺", True), ("privacy", "个人数据/隐私", True),
    ("credential", "凭证/安全", True), ("legal", "法律", True),
]

def parse_body_topics(text):
    return [(k, zh, rev == "true") for k, zh, rev in re.findall(
        r'\{\s*key:\s*"([^"]+)",\s*name_zh:\s*"([^"]+)",\s*needs_human_review:\s*(true|false)\s*\}', text)]

def gap_report(body_topics):
    body = {k: rev for k, _, rev in body_topics}
    rows = []
    for cat, c in CATEGORIES.items():
        topic = BODY_MAP[cat]
        hard = cat in HARD_GATE
        if topic is None:
            status = "gap_no_topic" + ("_hard_gate_unreviewed" if hard else "")
        elif hard and not body.get(topic):
            status = "gap_hard_gate_unreviewed"
        elif hard:
            status = "ok_hard_gate_reviewed"
        else:
            status = "ok_routed"
        rows.append(dict(category=cat, label=c["label"], hard_gate=hard,
                         escalate_to=c["escalate"], body_topic=topic,
                         body_needs_human_review=body.get(topic) if topic else None,
                         status=status))
    reverse = [k for k in body if k not in BODY_MAP.values()]
    return rows, reverse

def make_patch_copy(body_text):
    """本地副本: 话题表换 10 类目/7 硬门标复核, 其余逻辑原样. 返回 (text, changed)."""
    block = "export const CUSTOMER_SERVICE_TOPICS = [\n" + "".join(
        f'  {{ key: "{k}", name_zh: "{zh}", needs_human_review: {str(rev).lower()} }},\n'
        for k, zh, rev in PATCH_TOPICS) + "] as const;"
    new, n = re.subn(r"export const CUSTOMER_SERVICE_TOPICS = \[.*?\n\] as const;",
                     block, body_text, count=1, flags=re.S)
    return new, n == 1 and new != body_text

def judge(category, switch="off"):
    """分诊判定 + 补丁后话题面: 硬门永不终裁, 凭证永不索要值."""
    r = dict(triage(category, switch))
    topic = next((t for t in PATCH_TOPICS if t[0] == category), None)
    r["patched_topic"] = topic[0] if topic else None
    r["patched_needs_human_review"] = topic[2] if topic else None
    if category == "credential":
        r["ask_credential_value"] = False
    r.update(sellable=0, price=None, purchasable=False)
    return r

def selftest():
    body_text = open(BODY, encoding="utf-8").read()
    body_topics = parse_body_topics(body_text)
    rows, reverse = gap_report(body_topics)
    patched, changed = make_patch_copy(body_text)
    p_topics = parse_body_topics(patched)
    cases = [
        (len(CATEGORIES) == 10 and len(HARD_GATE) == 7, "骨架10类目7硬门"),
        (SWITCH_DEFAULT == "off" and judge("usage")["action"] == "reject_switch_off", "默认关拒"),
        (all(judge(c, "on")["action"] == "escalate" and judge(c, "on")["cs_can_finalize"] is False
             and judge(c, "on")["draft_only"] is True for c in HARD_GATE), "7硬门只分诊不终裁"),
        (judge("money", "on")["escalate_to"] == "james_money_gate"
         and judge("refund", "on")["escalate_to"] == "james_money_gate", "钱退款升级钱门"),
        (judge("punishment", "on")["escalate_to"] == "commander_review"
         and judge("commitment", "on")["escalate_to"] == "commander_review", "处罚承诺升级指挥官"),
        (judge("privacy", "on")["escalate_to"] == "legal_gate"
         and judge("legal", "on")["escalate_to"] == "legal_gate", "隐私法律升级法律门"),
        (judge("credential", "on")["escalate_to"] == "security_gate"
         and judge("credential", "on")["ask_credential_value"] is False, "凭证安全门不索要值"),
        (judge("usage", "on")["action"] == "answer" and judge("bug", "on")["action"] == "route"
         and judge("account", "on")["action"] == "route", "非硬门答/转队列"),
        (judge("nope_x", "on")["ok"] is False, "未知类目fail-closed"),
        (len(body_topics) == 5 and [k for k, _, r in body_topics if r] == ["refund", "appeal"],
         "本体5话题仅退款申诉标复核"),
        (sum(r["status"].startswith("gap_no_topic_hard") for r in rows) == 5,
         "缺口:5硬门无独立话题未标复核(钱/承诺/隐私/凭证/法律)"),
        (sum(r["status"] == "gap_no_topic" for r in rows) == 2, "缺口:使用/故障无独立话题"),
        (reverse == ["data", "other"], "反向缺口:本体data/other骨架无对应类目"),
        (changed and len(p_topics) == 10
         and [k for k, _, r in p_topics if r] == [k for k, _, r in PATCH_TOPICS if r]
         and len([1 for _, _, r in p_topics if r]) == 7, "补丁副本10话题7硬门标复核"),
        ("price: null" in patched and "purchasable: false" in patched
         and judge("refund", "on")["sellable"] == 0, "补丁不动price/purchasable/sellable"),
        (hashlib.sha256(body_text.encode()).hexdigest()
         == hashlib.sha256(open(BODY, encoding="utf-8").read().encode()).hexdigest(), "本体未改"),
    ]
    bad = [n for ok, n in cases if not ok]
    print(f"selftest {'ok' if not bad else 'FAIL ' + str(bad)} {len(cases)-len(bad)}/{len(cases)} "
          f"categories=10 hard_gate=7 body_topics={len(body_topics)} "
          f"gap_hard={sum(r['status'].startswith('gap_no_topic_hard') for r in rows)} "
          f"patch_topics={len(p_topics)} sellable=0")
    return 0 if not bad else 1

if __name__ == "__main__":
    if "--write-patch" in sys.argv:
        os.makedirs(WORK, exist_ok=True)
        body_text = open(BODY, encoding="utf-8").read()
        patched, changed = make_patch_copy(body_text)
        dst = os.path.join(WORK, "membership-customer-service-face-core.ts")
        open(dst, "w", encoding="utf-8").write(patched)
        rows, reverse = gap_report(parse_body_topics(body_text))
        print(json.dumps(dict(changed=changed, dst=dst, bytes=len(patched.encode()),
                              sha256=hashlib.sha256(patched.encode()).hexdigest(),
                              gaps=rows, reverse_gaps=reverse), ensure_ascii=False))
        sys.exit(0 if changed else 1)
    sys.exit(selftest())
