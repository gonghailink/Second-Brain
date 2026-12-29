"""Skeleton bottom-input routing: own brain first, default private.

Skeleton first, holographic Jarvis design later. The skin renders the
bottom bar (plus button, text field, microphone, send) and forwards the
raw text; routing, target state, and permission state are decided here,
never by the skin. Judgment lives in the membership system, the bus
only verifies can_use. Reserved targets (matrix social, call) stay
grey for everyone, admin included. Routing never fabricates an answer:
ask/search inputs only register as pending, executed=False, and the
audit trail never records the private text itself.
"""

import cockpit_skeleton
import skeleton_permissions

MAX_CHARS = 2000
PLACEHOLDER = "Say or type what you want..."

TARGETS = [
    {"id": "own_brain", "label": "我的大脑·默认对话",
     "state": "skeleton_slot", "default": True, "private": True},
    {"id": "daily_group", "label": "日常协同群",
     "state": "internal_only", "default": False, "private": True},
    {"id": "dev_group", "label": "开发群",
     "state": "internal_only", "default": False, "private": True},
    {"id": "third_party_ai", "label": "自带Key第三方AI",
     "state": "pending_verify", "default": False, "private": False},
    {"id": "matrix_social", "label": "矩阵社交",
     "state": "reserved_grey", "default": False, "private": True},
    {"id": "call", "label": "通话",
     "state": "reserved_grey", "default": False, "private": True},
]
TARGET_IDS = [t["id"] for t in TARGETS]
RESERVED_TARGETS = [t["id"] for t in TARGETS
                    if t["state"] == "reserved_grey"]
INTERNAL_TARGETS = [t["id"] for t in TARGETS
                    if t["state"] == "internal_only"]

INTENTS = ["ask_brain", "navigate_face", "search_meaning"]
ATTACH_KINDS = [
    {"id": "image", "label": "图片", "state": "pending_verify"},
    {"id": "file", "label": "文件", "state": "pending_verify"},
    {"id": "link", "label": "链接", "state": "pending_verify"},
    {"id": "voice_note", "label": "语音", "state": "microphone_disabled"},
]
FORBIDDEN = [
    "skin_decides_input_route", "matrix_social_default_open",
    "third_party_ai_default_target", "microphone_open_before_release",
    "fabricate_brain_answer", "audit_records_private_text",
    "admin_bypasses_reserved_target", "expose_bus_to_skin",
    "expose_membership_address_to_skin", "swap_centre_brain",
]

# Navigation keywords per blueprint face. Every face must carry at
# least one keyword; unlisted faces are named, never silently dropped.
FACE_KEYWORDS = {
    "membership_admin": ["用户列表", "会员管理员", "每个用户"],
    "data_types": ["数据类型", "数据分类"],
    "teaching": ["知识教学", "教学栏目", "教学"],
    "membership_shop": ["会员购买", "买会员", "会员档位", "升级会员"],
    "internal_groups": ["内部群", "日常群", "开发群", "群聊"],
    "settings": ["个人中心", "通用设置", "账号设置"],
    "charts": ["线图", "图表", "数据图表"],
    "media": ["媒体", "音乐", "视频", "地图"],
    "appearance": ["设置显示", "皮肤", "主题", "星云", "光流"],
    "matrix": ["矩阵社交", "矩阵"],
    "market": ["扩展商店", "开发者市场", "市场"],
    "things": ["万物接口", "万物", "设备接口"],
    "erp": ["ERP", "工单"],
    "alchemy": ["数据炼金", "炼金", "售卖部"],
    "junshi": ["军师"],
    "meaning": ["意义引擎", "检索"],
    "aladdin": ["阿拉丁", "采集"],
    "bus": ["总线"],
    "brain": ["大脑面", "收藏记忆"],
    "runtime": ["运行矩阵", "线程"],
    "backup": ["备份", "存储"],
    "call": ["通话", "打电话", "视频通话"],
    "safety": ["安全合规", "安全", "合规"],
    "engines": ["引擎", "三能力"],
    "office": ["协同办公", "办公"],
    "cloud": ["网盘", "云端办公", "云盘"],
    "licence": ["许可", "三锁"],
    "education": ["教育P0", "教育数据", "教育"],
    "blueprint": ["图纸", "导航总图", "浏览"],
    "release": ["放行闸", "部署放行"],
    "registration": ["注册"],
    "privacy": ["数据主权", "隐私"],
    "password_reset": ["找回密码", "重置密码"],
    "email_verification": ["邮箱验证", "验证邮箱"],
}
NAV_PREFIXES = ["打开", "进入", "去到", "去", "open ", "go to "]
SEARCH_PREFIXES = ["搜索", "查找", "检索一下", "search "]


def _keywords(face):
    words = list(FACE_KEYWORDS.get(face["id"], []))
    label = face.get("label") or ""
    if label and label not in words:
        words.append(label)
    return words


def _match_face(faces, text):
    best = None
    for face in faces:
        for word in _keywords(face):
            if word and word in text:
                if best is None or len(word) > best[1]:
                    best = (face, len(word), word)
    return best[0] if best else None


def payload(faces, role="admin", tier="free"):
    if role not in skeleton_permissions.ROLES:
        return {"ok": False, "error": "unknown_skeleton_role"}
    if tier not in cockpit_skeleton.TIER_ORDER:
        return {"ok": False, "error": "unknown_membership_tier"}
    perms = skeleton_permissions.payload(faces, role=role, tier=tier)
    if not perms.get("ok"):
        return perms
    routes = []
    for face in faces:
        row = next(r for r in perms["rows"]
                   if r["face_id"] == face["id"])
        routes.append({
            "face_id": face["id"], "label": face.get("label"),
            "path": face.get("path"), "keywords": _keywords(face),
            "access_state": row["access_state"],
            "activatable": row["activatable"],
        })
    unkeyworded = sorted(f["id"] for f in faces
                         if not FACE_KEYWORDS.get(f["id"]))
    unknown_mapped = sorted(fid for fid in FACE_KEYWORDS
                            if fid not in {f["id"] for f in faces})
    return {
        "ok": True,
        "skeleton_only": True,
        "design_attached": False,
        "design": "holographic_jarvis_pending_attach",
        "deployed": False,
        "online": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "sample_data": True,
        "admin_superset_same_path": True,
        "centre": "brain",
        "centre_swappable": False,
        "judge": "membership",
        "bus_role": "verify_only_can_use",
        "bus_exposed": False,
        "membership_address_exposed": False,
        "role": role,
        "tier": tier,
        "bottom_bar": {
            "region": "bottom_input",
            "placeholder": PLACEHOLDER,
            "plus_button": True,
            "plus_menu": [a["id"] for a in ATTACH_KINDS],
            "send_button": True,
            "microphone_enabled": False,
            "own_brain_first": True,
            "default_target": "own_brain",
            "default_private": True,
            "matrix_social_state": "OFF_RESERVED",
            "matrix_social_enabled": False,
            "max_chars": MAX_CHARS,
            "audit_records_text": False,
        },
        "targets": TARGETS,
        "target_total": len(TARGETS),
        "reserved_targets": RESERVED_TARGETS,
        "intents": INTENTS,
        "attach_kinds": ATTACH_KINDS,
        "routes": routes,
        "route_total": len(routes),
        "face_total": len(faces),
        "route_closure": (len(routes) == len(faces)
                          and not unkeyworded and not unknown_mapped
                          and perms["permission_closure"]),
        "unkeyworded_faces": unkeyworded,
        "unknown_mapped_faces": unknown_mapped,
        "access_counts": perms["access_counts"],
        "forbidden": FORBIDDEN,
        "blockers": cockpit_skeleton.BLOCKERS,
    }


def route_input(faces, text, target="own_brain", role="admin",
                tier="free", attachment=None):
    text = (text or "").strip()
    target = (target or "own_brain").strip() or "own_brain"
    role = (role or "").strip()
    tier = (tier or "").strip()
    attachment = (attachment or "").strip() or None
    if role not in skeleton_permissions.ROLES:
        return {"ok": False, "error": "unknown_skeleton_role",
                "applied": False, "executed": False}
    if tier not in cockpit_skeleton.TIER_ORDER:
        return {"ok": False, "error": "unknown_membership_tier",
                "applied": False, "executed": False}
    if target not in TARGET_IDS:
        return {"ok": False, "error": "unknown_input_target",
                "applied": False, "executed": False}
    if not text:
        return {"ok": False, "error": "input_text_required",
                "applied": False, "executed": False}
    if len(text) > MAX_CHARS:
        return {"ok": False, "error": "input_text_too_long",
                "max_chars": MAX_CHARS,
                "applied": False, "executed": False}
    attach = None
    if attachment is not None:
        attach = next((a for a in ATTACH_KINDS
                       if a["id"] == attachment), None)
        if attach is None:
            return {"ok": False, "error": "unknown_attach_kind",
                    "applied": False, "executed": False}
        if attach["state"] == "microphone_disabled":
            return {"ok": False, "error": "microphone_not_enabled",
                    "applied": False, "executed": False}
    base = {
        "ok": True, "applied": False, "executed": False,
        "design_attached": False, "deployed": False,
        "target": target, "role": role, "tier": tier,
        "default_private": True, "own_brain_first": True,
        "answer": None, "results": [],
        "attachment": ({"kind": attach["id"], "state": attach["state"],
                        "uploaded": False, "stored": False}
                       if attach else None),
        "audit_records_text": False,
        "verdict": "待补",
        "blockers": cockpit_skeleton.BLOCKERS,
        "sellable": 0, "charging": False,
    }
    if target in RESERVED_TARGETS:
        return dict(base, intent="reserved_target",
                    state="reserved_grey", activatable=False,
                    error="input_target_off_reserved",
                    route=["bottom_input", "reserved_grey",
                           "helmsman_release_before_open"])
    if target in INTERNAL_TARGETS and role != "admin":
        return dict(base, intent="internal_target",
                    state="admin_required_grey", activatable=False,
                    error="input_target_admin_required",
                    route=["bottom_input", "membership_judges",
                           "admin_required_grey"])
    if target == "third_party_ai":
        return dict(base, intent="third_party_ai",
                    state="pending_verify", activatable=False,
                    error="third_party_ai_not_verified",
                    route=["bottom_input", "user_layer_key_verify",
                           "labelled_restricted_auditable"])
    lowered = text.lower()
    is_nav = any(lowered.startswith(p) for p in NAV_PREFIXES)
    is_search = any(lowered.startswith(p) for p in SEARCH_PREFIXES)
    if is_nav:
        face = _match_face(faces, text)
        if face is None:
            return {"ok": False, "error": "unknown_navigation_face",
                    "applied": False, "executed": False}
        perms = skeleton_permissions.payload(
            faces, role=role, tier=tier, face_id=face["id"])
        row = perms["selected"]
        return dict(base, intent="navigate_face",
                    state=row["access_state"],
                    activatable=row["activatable"],
                    face_id=face["id"], label=face.get("label"),
                    path=face.get("path") if row["activatable"] else None,
                    route=["bottom_input", "membership_judges",
                           "bus_verifies_can_use", "skin_renders_face"])
    if is_search:
        perms = skeleton_permissions.payload(
            faces, role=role, tier=tier, face_id="meaning")
        row = perms["selected"] if perms.get("ok") else None
        state = row["access_state"] if row else "pending_retrieval"
        return dict(base, intent="search_meaning",
                    state=("pending_retrieval"
                           if state == "allowed" else state),
                    activatable=False, face_id="meaning",
                    path="/cockpit/meaning" if state == "allowed" else None,
                    route=["bottom_input", "meaning_engine_pending",
                           "evidence_before_answer"])
    return dict(base, intent="ask_brain", state="pending_brain_input",
                activatable=False, face_id="brain",
                path="/cockpit/brain",
                route=["bottom_input", "own_brain_first",
                       "default_private", "answer_after_readback"])


# --- Pending dialogue queue (gap: dialogue engine not wired) ---
# Ask/search sends used to vanish after the preview response. They now
# register in a bounded pending queue the future engine consumes.
# The queue never fabricates an answer: answer stays None, executed
# stays False, engine_wired stays False until real wiring + read-back.
# Private text lives only in the queue record (0600 file when a path
# is configured); public status/audit never carry the text.
import hashlib as _hashlib
import json as _json
import os as _os
import pathlib as _pathlib
import re as _re
import secrets as _secrets
import threading as _threading
import time as _time

QUEUE_MAX_PENDING = 1000
# Per-owner pending quota: one owner must not fill the whole
# global queue and starve every other user while unwired.
QUEUE_MAX_PENDING_PER_OWNER = 100
# Cancelled rows become text-free tombstones (digest only, for
# idempotency) and are bounded too: private text must not outlive
# cancellation, and the queue file must not grow without limit.
QUEUE_MAX_CANCELLED = 1000
# Pending private text must not be retained indefinitely while the
# dialogue engine is unwired: pending rows older than the TTL expire,
# their text is scrubbed, and only a bounded hash tombstone remains.
QUEUE_PENDING_TTL_SECONDS = 7 * 24 * 3600
QUEUE_MAX_EXPIRED = 1000
QUEUE_CLAIM_LEASE_SECONDS = 120
# A worker on a long answer renews its lease by heartbeat
# instead of letting it expire into a duplicate claim; renewals
# are capped so a dead worker can strand a row for at most
# lease + cap * lease seconds, never forever.
QUEUE_MAX_CLAIM_RENEWALS = 10
QUEUE_MAX_ATTEMPTS = 3
QUEUE_FAIL_REASONS = ("engine_error", "engine_timeout",
                      "engine_unavailable")
QUEUE_MAX_ANSWER_CHARS = 8000
QUEUE_COMPLETED_TTL_SECONDS = 7 * 24 * 3600
QUEUE_INTENTS = ("ask_brain", "search_meaning")
QUEUE_ANSWER_RATINGS = ("helpful", "not_helpful")
# Follow-up chain (gap 2): a completed answer could only be
# acked (scrubbed) or left to expire; asking a follow-up meant a
# fresh unlinked question and the thread context was lost. A
# follow-up is a new pending row linked to its parent by id only
# (parent answer text is never copied into the child), inheriting
# intent/target, depth-capped so a thread cannot grow unbounded.
QUEUE_MAX_FOLLOWUP_DEPTH = 20
# Answer bookmark (gap 2): unacknowledged answers scrub after the
# completed TTL and ack scrubs at once, so a useful answer could
# only be copied out by hand. The owner may explicitly bookmark
# up to this many own completed answers; bookmarked answers are
# retained (no TTL sweep, ack named-blocked) until unbookmarked,
# which restores normal expiry. Retention is owner-chosen and
# bounded, never silent or unlimited.
QUEUE_MAX_BOOKMARKED_PER_OWNER = 20
QUEUE_BOOKMARK_ACTIONS = ("bookmark", "unbookmark")
_IDEMPOTENCY_RE = _re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_DIALOGUE_ID_RE = _re.compile(r"^dlg_[0-9a-f]{32}$")
# Owner binding: rows carry only sha256(owner_id), never the raw id.
# Idempotency keys are scoped per owner and cancel is owner-only, so
# one user can neither see nor cancel another user's pending private
# input. Legacy rows written before binding load as unowned ("") and
# stay cancellable by the local session (migration path, counted in
# status); every new row is owner-bound.
_OWNER_RE = _re.compile(r"^[A-Za-z0-9_.@-]{1,128}$")
DEFAULT_OWNER = "local_sample_owner"


def _owner_digest(owner_id):
    return _hashlib.sha256(str(owner_id).encode()).hexdigest()


class DialogueQueueError(ValueError):
    pass


class PendingDialogueQueue:
    def __init__(self, path=None):
        self._path = _pathlib.Path(path) if path else None
        self._lock = _threading.Lock()
        self._rows = []
        if self._path and self._path.exists():
            self._load()

    def _load(self):
        if self._path.is_symlink():
            raise DialogueQueueError("dialogue_queue_path_symlink_forbidden")
        try:
            raw = _json.loads(self._path.read_text(encoding="utf-8"))
        except Exception:
            raise DialogueQueueError("dialogue_queue_corrupt")
        if not isinstance(raw, dict) or set(raw) != {"version", "rows"} \
                or raw["version"] != 1 or not isinstance(raw["rows"], list):
            raise DialogueQueueError("dialogue_queue_corrupt")
        for row in raw["rows"]:
            if isinstance(row, dict):
                # Follow-up link fields are optional on disk
                # (absent = root row, old shape); strip them for
                # the shape check, defaults restored below.
                _parent = row.pop("parent_dialogue_id", "")
                _depth = row.pop("followup_depth", 0)
                _bookmarked = row.pop("answer_bookmarked_at", 0)
            else:
                _parent, _depth, _bookmarked = "", 0, 0
            if not isinstance(row, dict) or set(row) not in (
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "answer", "answer_sha256", "completed_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at",
                     "edited_at", "edit_count"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at",
                     "edited_at", "edit_count", "boosted_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "answer", "answer_sha256", "completed_at",
                     "answer_rating", "answer_rated_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at",
                     "answer_rating", "answer_rated_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at",
                     "edited_at", "edit_count",
                     "answer_rating", "answer_rated_at"},
                    {"id", "intent", "text", "target", "role", "tier",
                     "state", "created_at", "idempotency_key",
                     "text_sha256", "owner_sha256", "attempts",
                     "claim_token_sha256", "claim_expires_at",
                     "claim_renewals",
                     "answer", "answer_sha256", "completed_at",
                     "edited_at", "edit_count", "boosted_at",
                     "answer_rating", "answer_rated_at"}):
                raise DialogueQueueError("dialogue_queue_corrupt")
            row.setdefault("owner_sha256", "")
            row.setdefault("attempts", 0)
            row.setdefault("claim_token_sha256", "")
            row.setdefault("claim_expires_at", 0)
            row.setdefault("answer", "")
            row.setdefault("answer_sha256", "")
            row.setdefault("completed_at", 0)
            row.setdefault("claim_renewals", 0)
            row.setdefault("edited_at", 0)
            row.setdefault("edit_count", 0)
            row.setdefault("boosted_at", 0)
            row.setdefault("answer_rating", "")
            row.setdefault("answer_rated_at", 0)
            row["parent_dialogue_id"] = _parent
            row["followup_depth"] = _depth
            row["answer_bookmarked_at"] = _bookmarked
            if not isinstance(row["attempts"], int) \
                    or isinstance(row["attempts"], bool) \
                    or not 0 <= row["attempts"] <= QUEUE_MAX_ATTEMPTS \
                    or not isinstance(row["claim_renewals"], int) \
                    or isinstance(row["claim_renewals"], bool) \
                    or not 0 <= row["claim_renewals"] \
                    <= QUEUE_MAX_CLAIM_RENEWALS \
                    or not isinstance(row["edited_at"], int) \
                    or isinstance(row["edited_at"], bool) \
                    or row["edited_at"] < 0 \
                    or not isinstance(row["edit_count"], int) \
                    or isinstance(row["edit_count"], bool) \
                    or not 0 <= row["edit_count"] <= 100 \
                    or (row["edit_count"] == 0) != (row["edited_at"] == 0) \
                    or not isinstance(row["boosted_at"], int) \
                    or isinstance(row["boosted_at"], bool) \
                    or row["boosted_at"] < 0 \
                    or (row["boosted_at"] and row["state"] != "pending") \
                    or row["answer_rating"] not in \
                    ("",) + QUEUE_ANSWER_RATINGS \
                    or not isinstance(row["answer_rated_at"], int) \
                    or isinstance(row["answer_rated_at"], bool) \
                    or row["answer_rated_at"] < 0 \
                    or (row["answer_rating"] == "") \
                    != (row["answer_rated_at"] == 0) \
                    or (row["answer_rating"] \
                        and not row.get("completed_at")) \
                    or not isinstance(row["parent_dialogue_id"], str) \
                    or (row["parent_dialogue_id"] and not \
                        _DIALOGUE_ID_RE.match( \
                            row["parent_dialogue_id"])) \
                    or row["parent_dialogue_id"] == row.get("id") \
                    or not isinstance(row["followup_depth"], int) \
                    or isinstance(row["followup_depth"], bool) \
                    or not 0 <= row["followup_depth"] \
                    <= QUEUE_MAX_FOLLOWUP_DEPTH \
                    or bool(row["parent_dialogue_id"]) \
                    != (row["followup_depth"] > 0) \
                    or not isinstance(row["answer_bookmarked_at"], int) \
                    or isinstance(row["answer_bookmarked_at"], bool) \
                    or row["answer_bookmarked_at"] < 0 \
                    or (row["answer_bookmarked_at"] \
                        and row["state"] != "completed") \
                    or not isinstance(row["claim_expires_at"], int) \
                    or (row["claim_token_sha256"] and not _re.match(
                        r"^[0-9a-f]{64}$",
                        str(row["claim_token_sha256"]))):
                raise DialogueQueueError("dialogue_queue_corrupt")
            if row["owner_sha256"] and not _re.match(
                    r"^[0-9a-f]{64}$", str(row["owner_sha256"])):
                raise DialogueQueueError("dialogue_queue_corrupt")
            if not _DIALOGUE_ID_RE.match(str(row["id"])) \
                    or row["intent"] not in QUEUE_INTENTS \
                    or row["state"] not in ("pending", "claimed",
                                            "cancelled", "expired",
                                            "failed", "completed",
                                            "acknowledged",
                                            "dismissed") \
                    or not isinstance(row["created_at"], int) \
                    or not isinstance(row["text"], str) \
                    or len(row["text"]) > MAX_CHARS \
                    or not _re.match(r"^[0-9a-f]{64}$",
                                     str(row["text_sha256"])):
                raise DialogueQueueError("dialogue_queue_corrupt")
            if row["state"] in ("pending", "claimed"):
                if not row["text"] or row["text_sha256"] != \
                        _hashlib.sha256(row["text"].encode()).hexdigest():
                    raise DialogueQueueError("dialogue_queue_corrupt")
                if row["state"] == "claimed" and (
                        not row["claim_token_sha256"]
                        or row["claim_expires_at"] <= 0):
                    raise DialogueQueueError("dialogue_queue_corrupt")
                if row["state"] == "pending" and \
                        row["claim_token_sha256"]:
                    raise DialogueQueueError("dialogue_queue_corrupt")
            elif row["state"] == "completed":
                if row["text"] or row["claim_token_sha256"] \
                        or not isinstance(row["answer"], str) \
                        or not row["answer"] \
                        or len(row["answer"]) > QUEUE_MAX_ANSWER_CHARS \
                        or row["answer_sha256"] != _hashlib.sha256(
                            row["answer"].encode()).hexdigest() \
                        or not isinstance(row["completed_at"], int) \
                        or row["completed_at"] <= 0:
                    raise DialogueQueueError("dialogue_queue_corrupt")
            elif row["answer"]:
                raise DialogueQueueError("dialogue_queue_corrupt")
            elif row["text"]:
                # Legacy cancelled row still carrying private text:
                # verify it, then scrub it on load; the next save
                # persists the tombstone without the text.
                if row["text_sha256"] != _hashlib.sha256(
                        row["text"].encode()).hexdigest():
                    raise DialogueQueueError("dialogue_queue_corrupt")
                row["text"] = ""
        self._rows = raw["rows"]
        # Expired pending text is scrubbed on load; the next save
        # persists the tombstone without the private text.
        self._sweep_expired_locked(int(_time.time()))
        self._prune_cancelled_locked()

    def _sweep_expired_locked(self, now):
        # TTL expiry scrubs private text; an expired claim lease
        # returns the row to pending (attempt already consumed),
        # or fails it once attempts are exhausted, so a dead
        # worker can neither strand nor loop a row forever.
        changed = 0
        for row in self._rows:
            if row["state"] in ("pending", "claimed") and \
                    now - row["created_at"] >= QUEUE_PENDING_TTL_SECONDS:
                row["state"] = "expired"
                row["text"] = ""
                row["boosted_at"] = 0
                row["claim_token_sha256"] = ""
                row["claim_expires_at"] = 0
                changed += 1
            elif row["state"] == "completed" and \
                    not row.get("answer_bookmarked_at") and \
                    now - row.get("completed_at", now) >= \
                    QUEUE_COMPLETED_TTL_SECONDS:
                row["state"] = "expired"
                row["answer"] = ""
                changed += 1
            elif row["state"] == "claimed" and \
                    now >= row["claim_expires_at"]:
                row["claim_token_sha256"] = ""
                row["claim_expires_at"] = 0
                if row["attempts"] >= QUEUE_MAX_ATTEMPTS:
                    row["state"] = "failed"
                    row["text"] = ""
                    row["boosted_at"] = 0
                else:
                    row["state"] = "pending"
                changed += 1
        if changed:
            self._prune_cancelled_locked()
        return changed

    def _prune_cancelled_locked(self):
        tombstones = [r for r in self._rows
                      if r["state"] in ("cancelled", "expired",
                                        "failed", "acknowledged",
                                        "dismissed")]
        excess = len(tombstones) - QUEUE_MAX_CANCELLED
        if excess > 0:
            drop = {id(r) for r in tombstones[:excess]}
            self._rows = [r for r in self._rows if id(r) not in drop]

    def _save_locked(self):
        if not self._path:
            return
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(self._path.suffix + ".tmp")
        rows = []
        for r in self._rows:
            row = dict(r)
            if not row.get("answer_rating"):
                row.pop("answer_rating", None)
                row.pop("answer_rated_at", None)
            if not row.get("parent_dialogue_id"):
                row.pop("parent_dialogue_id", None)
                row.pop("followup_depth", None)
            if not row.get("answer_bookmarked_at"):
                row.pop("answer_bookmarked_at", None)
            rows.append(row)
        data = _json.dumps({"version": 1, "rows": rows},
                           ensure_ascii=False).encode()
        fd = _os.open(tmp, _os.O_WRONLY | _os.O_CREAT | _os.O_TRUNC, 0o600)
        try:
            _os.write(fd, data)
            _os.fsync(fd)
        finally:
            _os.close(fd)
        _os.replace(tmp, self._path)
        _os.chmod(self._path, 0o600)

    def enqueue(self, intent, text, target="own_brain", role="admin",
                tier="free", idempotency_key=None,
                owner_id=DEFAULT_OWNER, now=None):
        text = (text or "").strip()
        key = (idempotency_key or "").strip() or None
        if intent not in QUEUE_INTENTS:
            return {"ok": False, "error": "dialogue_intent_not_queueable",
                    "queued": False, "executed": False, "answer": None}
        if not text or len(text) > MAX_CHARS:
            return {"ok": False, "error": "input_text_required",
                    "queued": False, "executed": False, "answer": None}
        if key is not None and not _IDEMPOTENCY_RE.match(key):
            return {"ok": False, "error": "invalid_idempotency_key",
                    "queued": False, "executed": False, "answer": None}
        if not isinstance(owner_id, str) \
                or not _OWNER_RE.match(owner_id):
            return {"ok": False, "error": "dialogue_owner_invalid",
                    "queued": False, "executed": False, "answer": None}
        owner_digest = _owner_digest(owner_id)
        digest = _hashlib.sha256(text.encode()).hexdigest()
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    self._rows = snapshot
                    return {"ok": False,
                            "error": "dialogue_queue_write_failed",
                            "queued": False, "executed": False,
                            "answer": None}
            if key is not None:
                for row in self._rows:
                    if row["idempotency_key"] == key \
                            and row.get("owner_sha256", "") \
                            == owner_digest:
                        if row["text_sha256"] != digest \
                                or row["intent"] != intent:
                            return {"ok": False, "queued": False,
                                    "error": "idempotency_key_conflict",
                                    "executed": False, "answer": None}
                        return self._public(row, duplicate=True)
            owner_pending = sum(
                1 for r in self._rows
                if r["state"] in ("pending", "claimed")
                and r.get("owner_sha256", "") == owner_digest)
            if owner_pending >= QUEUE_MAX_PENDING_PER_OWNER:
                return {"ok": False,
                        "error": "dialogue_owner_queue_full",
                        "queued": False, "executed": False,
                        "answer": None,
                        "max_pending_per_owner":
                            QUEUE_MAX_PENDING_PER_OWNER}
            pending = sum(1 for r in self._rows
                          if r["state"] in ("pending", "claimed"))
            if pending >= QUEUE_MAX_PENDING:
                return {"ok": False, "error": "dialogue_queue_full",
                        "queued": False, "executed": False,
                        "answer": None}
            row = {"id": "dlg_" + _secrets.token_hex(16),
                   "intent": intent, "text": text, "target": target,
                   "role": role, "tier": tier, "state": "pending",
                   "created_at": now,
                   "idempotency_key": key, "text_sha256": digest,
                   "owner_sha256": owner_digest, "attempts": 0,
                   "claim_token_sha256": "",
                   "claim_expires_at": 0, "claim_renewals": 0,
                   "answer": "",
                   "answer_sha256": "", "completed_at": 0,
                   "edited_at": 0, "edit_count": 0, "boosted_at": 0,
                   "parent_dialogue_id": "", "followup_depth": 0}
            self._rows.append(row)
            try:
                self._save_locked()
            except Exception:
                self._rows.pop()
                return {"ok": False, "error": "dialogue_queue_write_failed",
                        "queued": False, "executed": False,
                        "answer": None}
            return self._public(row, duplicate=False)

    def _public(self, row, duplicate=False):
        return {"ok": True, "queued": True, "duplicate": duplicate,
                "dialogue_id": row["id"], "intent": row["intent"],
                "state": row["state"], "executed": False,
                "text_scrubbed": row["state"] in ("cancelled", "expired",
                                                  "failed", "completed",
                                                  "acknowledged",
                                                  "dismissed"),
                "attempts": row.get("attempts", 0),
                "parent_dialogue_id":
                    row.get("parent_dialogue_id") or None,
                "followup_depth": row.get("followup_depth", 0),
                "owner_bound": bool(row.get("owner_sha256")),
                "answer": None, "engine_wired": False,
                "audit_records_text": False,
                "blocker": "dialogue_engine_not_wired",
                "sellable": 0, "charging": False}

    def cancel(self, dialogue_id, owner_id=DEFAULT_OWNER, now=None):
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot0 = [dict(r) for r in self._rows]
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    self._rows = snapshot0
                    return {"ok": False,
                            "error": "dialogue_queue_write_failed",
                            "executed": False, "answer": None}
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id), None)
            if row is None:
                return {"ok": False, "error": "dialogue_not_found",
                        "executed": False, "answer": None}
            # Owner-only cancel; another owner's row is reported as
            # not found so existence never leaks. Legacy unowned
            # rows stay cancellable by the local session.
            if row.get("owner_sha256") and (
                    not isinstance(owner_id, str)
                    or row["owner_sha256"] != _owner_digest(owner_id)):
                return {"ok": False, "error": "dialogue_not_found",
                        "executed": False, "answer": None}
            if row["state"] in ("cancelled", "expired", "failed",
                                "completed", "acknowledged",
                                "dismissed"):
                return self._public(row, duplicate=True)
            snapshot = [dict(r) for r in self._rows]
            row["state"] = "cancelled"
            row["boosted_at"] = 0
            row["text"] = ""  # cancellation scrubs the private text
            row["claim_token_sha256"] = ""
            row["claim_expires_at"] = 0
            self._prune_cancelled_locked()
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None}
            return self._public(row)

    def edit_pending(self, dialogue_id, new_text,
                     owner_id=DEFAULT_OWNER, now=None):
        # Owner edit of a still-pending question (gap 2): a typo
        # used to force cancel+requeue, losing queue place and
        # idempotency identity. Only pending rows are editable;
        # claimed rows are being worked and named-rejected, other
        # owners' rows stay not-found. Old text is replaced in
        # place (hash updated, old text never retained), queue
        # place/created_at/intent/target unchanged, edit capped.
        dialogue_id = (dialogue_id or "").strip()
        text = (new_text or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None}
        if not text or len(text) > MAX_CHARS:
            return {"ok": False, "error": "input_text_required",
                    "executed": False, "answer": None}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot0 = [dict(r) for r in self._rows]
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    self._rows = snapshot0
                    return {"ok": False,
                            "error": "dialogue_queue_write_failed",
                            "executed": False, "answer": None}
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id), None)
            if row is None or (row.get("owner_sha256") and (
                    not isinstance(owner_id, str)
                    or row["owner_sha256"] != _owner_digest(owner_id))):
                return {"ok": False, "error": "dialogue_not_found",
                        "executed": False, "answer": None}
            if row["state"] != "pending":
                return {"ok": False,
                        "error": "dialogue_edit_not_pending",
                        "state": row["state"],
                        "executed": False, "answer": None}
            if text == row["text"]:
                out = self._public(row, duplicate=True)
                out.update({"edited": False, "unchanged": True,
                            "edit_count": row.get("edit_count", 0)})
                return out
            if row.get("edit_count", 0) >= 100:
                return {"ok": False,
                        "error": "dialogue_edit_limit_reached",
                        "edit_count": row["edit_count"],
                        "executed": False, "answer": None}
            snapshot = [dict(r) for r in self._rows]
            row["text"] = text
            row["text_sha256"] = _hashlib.sha256(
                text.encode()).hexdigest()
            row["edited_at"] = now
            row["edit_count"] = row.get("edit_count", 0) + 1
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None}
            out = self._public(row)
            out.update({"edited": True, "unchanged": False,
                        "edit_count": row["edit_count"],
                        "edited_at": now,
                        "text_chars": len(text),
                        "queue_place_kept": True})
            return out

    def set_boost(self, dialogue_id, action,
                  owner_id=DEFAULT_OWNER, now=None):
        # Owner boost-to-front (gap 2): urgent question used to
        # wait behind the owner's own backlog with no recourse.
        # At most one boosted pending row per owner; boosting
        # another moves the boost. Boost only reorders within
        # the owner's own queue (fair round-robin across owners
        # unchanged), claimed rows named-rejected, other owners
        # not-found. Boost is consumed when claimed.
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None}
        if action not in ("boost", "unboost"):
            return {"ok": False,
                    "error": "dialogue_boost_action_invalid",
                    "executed": False, "answer": None}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot0 = [dict(r) for r in self._rows]
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    self._rows = snapshot0
                    return {"ok": False,
                            "error": "dialogue_queue_write_failed",
                            "executed": False, "answer": None}
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id), None)
            if row is None or (row.get("owner_sha256") and (
                    not isinstance(owner_id, str)
                    or row["owner_sha256"] != _owner_digest(owner_id))):
                return {"ok": False, "error": "dialogue_not_found",
                        "executed": False, "answer": None}
            if row["state"] != "pending":
                return {"ok": False,
                        "error": "dialogue_boost_not_pending",
                        "state": row["state"],
                        "executed": False, "answer": None}
            boosted = bool(row.get("boosted_at"))
            if (action == "boost") == boosted:
                out = self._public(row, duplicate=True)
                out.update({"boosted": boosted, "unchanged": True,
                            "boosted_at": row.get("boosted_at") or None,
                            "boost_limit_per_owner": 1,
                            "boost_scope": "owner_queue_only"})
                return out
            snapshot = [dict(r) for r in self._rows]
            moved_from = None
            if action == "boost":
                digest = row.get("owner_sha256", "")
                for other in self._rows:
                    if other is not row and other.get("boosted_at") \
                            and digest and \
                            other.get("owner_sha256", "") == digest:
                        other["boosted_at"] = 0
                        moved_from = other["id"]
                row["boosted_at"] = now
            else:
                row["boosted_at"] = 0
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None}
            out = self._public(row)
            out.update({"boosted": action == "boost",
                        "unchanged": False,
                        "boosted_at": row["boosted_at"] or None,
                        "boost_moved_from": moved_from,
                        "boost_limit_per_owner": 1,
                        "boost_scope": "owner_queue_only"})
            return out

    def purge_owner(self, owner_id=DEFAULT_OWNER):
        # 隐私本地删除：本人全部行（待处理/已完成/墓碑）整删，
        # 他人与旧无主行不动；写失败回滚具名。
        digest = _owner_digest(owner_id)
        if not digest:
            return {"ok": False, "error": "invalid_owner"}
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            kept = [r for r in self._rows
                    if r.get("owner_sha256", "") != digest]
            removed = len(self._rows) - len(kept)
            self._rows = kept
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_purge_write_failed"}
            return {"ok": True, "removed": removed}

    def list_own(self, owner_id=DEFAULT_OWNER, now=None):
        # Owner pending list: metadata only, private text is never
        # echoed back; other owners' rows and legacy unowned rows
        # are not listed, so existence never leaks across owners.
        if not isinstance(owner_id, str) \
                or not _OWNER_RE.match(owner_id):
            return {"ok": False, "error": "dialogue_owner_invalid",
                    "items": [], "pending_own_total": 0,
                    "completed_items": [], "completed_own_total": 0,
                    "completed_expiring_within_24h_total": 0,
                    "soonest_completed_answer_expires_at": None,
                    "completed_answer_named_empty":
                        "named_empty_no_completed_answer",
                    "terminal_items": [], "terminal_own_total": 0,
                    "terminal_by_state": {"failed": 0, "expired": 0},
                    "pending_quota_own": None,
                    "pending_quota_named_empty":
                        "named_empty_owner_invalid_no_quota",
                    "boosted_own_total": 0,
                    "boost_limit_per_owner": 1,
                    "bookmarked_own_total": 0,
                    "bookmark_limit_per_owner":
                        QUEUE_MAX_BOOKMARKED_PER_OWNER,
                    "bookmark_named_empty":
                        "named_empty_owner_invalid_no_bookmark",
                    "text_echoed": False, "executed": False,
                    "answer": None, "engine_wired": False,
                    "sellable": 0, "charging": False}
        now = int(_time.time()) if now is None else int(now)
        owner_digest = _owner_digest(owner_id)
        with self._lock:
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    pass  # scrubbed in memory; next save persists
            rows = [r for r in self._rows
                    if r["state"] in ("pending", "claimed")
                    and r.get("owner_sha256", "") == owner_digest]
            rows.sort(key=lambda r: (
                0 if r["state"] == "pending" and r.get("boosted_at")
                else 1, r["created_at"], r["id"]))
            done = [r for r in self._rows
                    if r["state"] == "completed"
                    and r.get("owner_sha256", "") == owner_digest]
            done.sort(key=lambda r: (r["completed_at"], r["id"]))
            # Answer expiry visibility (gap 2): unacknowledged
            # answers are scrubbed after the completed TTL, so the
            # owner list must show when each answer dies instead
            # of letting it vanish silently.
            completed_items = [{
                "dialogue_id": r["id"], "intent": r["intent"],
                "target": r["target"], "state": r["state"],
                "created_at": r["created_at"],
                "completed_at": r["completed_at"],
                "answer": r["answer"],
                "answer_chars": len(r["answer"]),
                "answer_sha256_prefix": r["answer_sha256"][:12],
                "answer_expires_at": (None
                    if r.get("answer_bookmarked_at") else
                    r["completed_at"]
                    + QUEUE_COMPLETED_TTL_SECONDS),
                "answer_age_seconds":
                    max(0, now - r["completed_at"]),
                "answer_seconds_left": (None
                    if r.get("answer_bookmarked_at") else max(
                        0, r["completed_at"]
                        + QUEUE_COMPLETED_TTL_SECONDS - now)),
                "answer_expiring_within_24h": (
                    not r.get("answer_bookmarked_at") and
                    r["completed_at"]
                    + QUEUE_COMPLETED_TTL_SECONDS - now
                    <= 24 * 3600),
                "answer_bookmarked":
                    bool(r.get("answer_bookmarked_at")),
                "answer_bookmarked_at":
                    r.get("answer_bookmarked_at") or None,
                "answer_retention_state": (
                    "bookmarked_retained_named"
                    if r.get("answer_bookmarked_at")
                    else "expires_named"),
                "bookmarkable": True,
                "answer_rating": r.get("answer_rating") or None,
                "answer_rated_at": r.get("answer_rated_at") or None,
                "parent_dialogue_id":
                    r.get("parent_dialogue_id") or None,
                "followup_depth": r.get("followup_depth", 0),
                "followupable": r.get("followup_depth", 0)
                < QUEUE_MAX_FOLLOWUP_DEPTH,
                "followup_total": sum(
                    1 for c in self._rows
                    if c.get("parent_dialogue_id") == r["id"]),
                "rateable": True,
                "answer_ratings": list(QUEUE_ANSWER_RATINGS),
            } for r in done]
            # Terminal visibility (gap 2): failed/expired rows used
            # to vanish from the owner list, so the owner could not
            # tell a question died. Metadata only: text already
            # scrubbed, answer stays None, other owners never listed.
            term = [r for r in self._rows
                    if r["state"] in ("failed", "expired")
                    and r.get("owner_sha256", "") == owner_digest]
            term.sort(key=lambda r: (r["created_at"], r["id"]))
            terminal_items = [{
                "dialogue_id": r["id"], "intent": r["intent"],
                "target": r["target"], "state": r["state"],
                "attempts": r.get("attempts", 0),
                "created_at": r["created_at"],
                "text_chars": 0,
                "text_sha256_prefix": r["text_sha256"][:12],
                "text_scrubbed": True, "answer": None,
            } for r in term]
            legacy_unowned = sum(
                1 for r in self._rows if not r.get("owner_sha256"))
            items = [{
                "dialogue_id": r["id"], "intent": r["intent"],
                "target": r["target"], "state": r["state"],
                "attempts": r.get("attempts", 0),
                "created_at": r["created_at"],
                "expires_at": r["created_at"]
                + QUEUE_PENDING_TTL_SECONDS,
                "age_seconds": max(0, now - r["created_at"]),
                "text_chars": len(r["text"]),
                "text_sha256_prefix": r["text_sha256"][:12],
                "editable": r["state"] == "pending",
                "boosted": bool(r.get("boosted_at")),
                "boosted_at": r.get("boosted_at") or None,
                "boostable": r["state"] == "pending",
                "edited_at": r.get("edited_at", 0) or None,
                "edit_count": r.get("edit_count", 0),
                "parent_dialogue_id":
                    r.get("parent_dialogue_id") or None,
                "followup_depth": r.get("followup_depth", 0),
            } for r in rows]
            # Owner pending quota visibility (gap 2): the cap is
            # 100 pending+claimed per owner, but owners only learned
            # it when a submit was rejected. Show used/remaining
            # and a near/at-limit state; counts own rows only.
            _used = len(items)
            _limit = QUEUE_MAX_PENDING_PER_OWNER
            pending_quota_own = {
                "used": _used, "limit": _limit,
                "remaining": max(0, _limit - _used),
                "percent": round(_used * 100.0 / _limit, 2),
                "state": ("at_limit" if _used >= _limit else
                          "near_limit" if _used >= _limit * 9 // 10
                          else "ok"),
                "counts_states": ["pending", "claimed"],
                "quota_is_engine": False}
        return {"ok": True, "items": items,
                "pending_own_total": len(items),
                "pending_quota_own": pending_quota_own,
                "pending_quota_named_empty": None,
                "boosted_own_total": sum(
                    1 for x in items if x["boosted"]),
                "boost_limit_per_owner": 1,
                "boost_scope": "owner_queue_only",
                "completed_items": completed_items,
                "completed_own_total": len(completed_items),
                "completed_expiring_within_24h_total": sum(
                    1 for x in completed_items
                    if x["answer_expiring_within_24h"]),
                "soonest_completed_answer_expires_at": (
                    min(x["answer_expires_at"]
                        for x in completed_items
                        if x["answer_expires_at"] is not None)
                    if any(x["answer_expires_at"] is not None
                           for x in completed_items) else None),
                "bookmarked_own_total": sum(
                    1 for x in completed_items
                    if x["answer_bookmarked"]),
                "bookmark_limit_per_owner":
                    QUEUE_MAX_BOOKMARKED_PER_OWNER,
                "bookmark_named_empty": (
                    None if any(x["answer_bookmarked"]
                                for x in completed_items)
                    else "named_empty_no_bookmarked_answer"),
                "bookmark_is_engine": False,
                "completed_answer_named_empty": (
                    None if completed_items else
                    "named_empty_no_completed_answer"),
                "terminal_items": terminal_items,
                "terminal_own_total": len(terminal_items),
                "terminal_by_state": {
                    "failed": sum(1 for x in terminal_items
                                  if x["state"] == "failed"),
                    "expired": sum(1 for x in terminal_items
                                   if x["state"] == "expired")},
                "legacy_unowned_total": legacy_unowned,
                "legacy_listed": False, "text_echoed": False,
                "executed": False, "answer": None,
                "engine_wired": False,
                "blocker": "dialogue_engine_not_wired",
                "sellable": 0, "charging": False,
                "deployed": False}

    def claim_next(self, worker_id, now=None):
        # Engine-worker claim lease (gap 2): exactly one worker
        # holds a row for QUEUE_CLAIM_LEASE_SECONDS; only the
        # token hash is stored. Claiming never fabricates an
        # answer: answer stays None and engine_wired False until
        # the real engine is wired by the helmsman.
        if not isinstance(worker_id, str) \
                or not _OWNER_RE.match(worker_id):
            return {"ok": False, "error": "dialogue_worker_invalid",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            rows = [r for r in self._rows if r["state"] == "pending"]
            if not rows:
                try:
                    self._save_locked()
                except Exception:
                    self._rows = snapshot
                    return {"ok": False,
                            "error": "dialogue_queue_write_failed",
                            "executed": False, "answer": None,
                            "engine_wired": False, "sellable": 0,
                            "charging": False}
                return {"ok": False, "error": "dialogue_queue_empty",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            # Fair claim order (skeleton gap 2): rank each active
            # row within its owner (claimed rows occupy a rank),
            # then claim lowest rank first, oldest within rank.
            # One owner flooding 100 pending rows cannot make a
            # later owner's first question wait behind all 100;
            # legacy unowned rows each form their own bucket.
            _active = sorted(
                (r for r in self._rows
                 if r["state"] in ("pending", "claimed")),
                key=lambda r: (
                    0 if r["state"] == "pending"
                    and r.get("boosted_at") else 1,
                    r["created_at"], r["id"]))
            _rank = {}
            _seen = {}
            for _r in _active:
                _bucket = (_r.get("owner_sha256")
                           or "legacy:" + _r["id"])
                _rank[_r["id"]] = _seen.get(_bucket, 0)
                _seen[_bucket] = _seen.get(_bucket, 0) + 1
            rows.sort(key=lambda r: (_rank[r["id"]],
                                     r["created_at"], r["id"]))
            row = rows[0]
            owner_active_rank = _rank[row["id"]]
            token = _secrets.token_urlsafe(24)
            row["state"] = "claimed"
            row["boosted_at"] = 0
            row["attempts"] = row.get("attempts", 0) + 1
            row["claim_token_sha256"] = _hashlib.sha256(
                token.encode()).hexdigest()
            row["claim_expires_at"] = now + QUEUE_CLAIM_LEASE_SECONDS
            row["claim_renewals"] = 0
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "intent": row["intent"], "target": row["target"],
                    "text": row["text"], "state": "claimed",
                    "claim_token": token,
                    "claim_expires_at": row["claim_expires_at"],
                    "attempts": row["attempts"],
                    "owner_active_rank": owner_active_rank,
                    "parent_dialogue_id":
                        row.get("parent_dialogue_id") or None,
                    "followup_depth": row.get("followup_depth", 0),
                    "claim_order":
                        "owner_round_robin_active_rank_then_created",
                    "max_attempts": QUEUE_MAX_ATTEMPTS,
                    "executed": False, "answer": None,
                    "engine_wired": False,
                    "blocker": "dialogue_engine_not_wired",
                    "sellable": 0, "charging": False,
                    "deployed": False}

    def _claimed_row_locked(self, dialogue_id, claim_token):
        if not _DIALOGUE_ID_RE.match(str(dialogue_id or "")) \
                or not isinstance(claim_token, str) \
                or not claim_token:
            return None
        digest = _hashlib.sha256(claim_token.encode()).hexdigest()
        for row in self._rows:
            if row["id"] == dialogue_id \
                    and row["state"] == "claimed" \
                    and row.get("claim_token_sha256") == digest:
                return row
        return None

    def renew_claim(self, dialogue_id, claim_token, now=None):
        # Lease heartbeat (gap 2): a worker still answering past
        # one lease renews instead of expiring into a duplicate
        # claim by another worker. Only the token holder renews,
        # only in the second half of the lease (early heartbeats
        # are unchanged and consume nothing), and renewals are
        # capped so a dead worker strands a row boundedly.
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = self._claimed_row_locked(dialogue_id, claim_token)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_claim_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            renewals = row.get("claim_renewals", 0)
            base = {"ok": True, "dialogue_id": row["id"],
                    "state": "claimed", "attempts": row["attempts"],
                    "claim_expires_at": row["claim_expires_at"],
                    "claim_renewals": renewals,
                    "max_claim_renewals": QUEUE_MAX_CLAIM_RENEWALS,
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}
            if row["claim_expires_at"] - now \
                    > QUEUE_CLAIM_LEASE_SECONDS // 2:
                base["renewed"] = False
                base["unchanged"] = "lease_not_in_renewal_window"
                return base
            if renewals >= QUEUE_MAX_CLAIM_RENEWALS:
                return {"ok": False,
                        "error": "dialogue_claim_renewal_limit",
                        "dialogue_id": row["id"], "state": "claimed",
                        "claim_expires_at": row["claim_expires_at"],
                        "claim_renewals": renewals,
                        "max_claim_renewals":
                            QUEUE_MAX_CLAIM_RENEWALS,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["claim_renewals"] = renewals + 1
            row["claim_expires_at"] = now + QUEUE_CLAIM_LEASE_SECONDS
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            base["renewed"] = True
            base["claim_expires_at"] = row["claim_expires_at"]
            base["claim_renewals"] = row["claim_renewals"]
            return base

    def release_claim(self, dialogue_id, claim_token, now=None):
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = self._claimed_row_locked(dialogue_id, claim_token)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_claim_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["state"] = "pending"
            row["claim_token_sha256"] = ""
            row["claim_expires_at"] = 0
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "pending", "attempts": row["attempts"],
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}

    def fail_claim(self, dialogue_id, claim_token, reason,
                   now=None):
        if reason not in QUEUE_FAIL_REASONS:
            return {"ok": False,
                    "error": "dialogue_fail_reason_invalid",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = self._claimed_row_locked(dialogue_id, claim_token)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_claim_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["claim_token_sha256"] = ""
            row["claim_expires_at"] = 0
            if row["attempts"] >= QUEUE_MAX_ATTEMPTS:
                row["state"] = "failed"
                row["text"] = ""
                self._prune_cancelled_locked()
            else:
                row["state"] = "pending"
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": row["state"],
                    "attempts": row["attempts"], "reason": reason,
                    "text_scrubbed": row["state"] == "failed",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}

    def complete_claim(self, dialogue_id, claim_token, answer,
                       now=None):
        # Completion delivery (gap 2): the claiming worker writes
        # the answer back exactly once under its lease token; the
        # private question text is scrubbed, only its hash stays.
        # This is a queue contract only: no engine is wired here
        # and nothing fabricates an answer on its own.
        if not isinstance(answer, str) or not answer.strip() \
                or len(answer) > QUEUE_MAX_ANSWER_CHARS:
            return {"ok": False,
                    "error": "dialogue_answer_invalid",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = self._claimed_row_locked(dialogue_id, claim_token)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_claim_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["state"] = "completed"
            row["text"] = ""
            row["answer"] = answer
            row["answer_sha256"] = _hashlib.sha256(
                answer.encode()).hexdigest()
            row["completed_at"] = now
            row["claim_token_sha256"] = ""
            row["claim_expires_at"] = 0
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "completed", "attempts": row["attempts"],
                    "completed_at": now, "text_scrubbed": True,
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}

    def ack_completed(self, dialogue_id, owner_id=DEFAULT_OWNER,
                      now=None):
        # Owner acknowledgement scrubs the delivered answer too,
        # leaving only hash tombstones; another owner's row is
        # reported as not found so existence never leaks.
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id
                        and r["state"] == "completed"
                        and r.get("owner_sha256")
                        and isinstance(owner_id, str)
                        and r["owner_sha256"]
                        == _owner_digest(owner_id)), None)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            if row.get("answer_bookmarked_at"):
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_answer_bookmarked_named",
                        "answer_bookmarked": True,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["state"] = "acknowledged"
            row["answer"] = ""
            self._prune_cancelled_locked()
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "acknowledged",
                    "answer_scrubbed": True,
                    "answer_rating": row.get("answer_rating") or None,
                    "answer_rating_retained": bool(
                        row.get("answer_rating")),
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}

    def rate_completed(self, dialogue_id, rating,
                       owner_id=DEFAULT_OWNER, now=None):
        # Owner answer feedback (gap 2): acknowledgement scrubbed
        # the answer and every quality signal with it, so a bad
        # answer left no trace the engine could learn from. The
        # owner rates a completed answer helpful/not_helpful
        # before ack; the rating (never the answer text) survives
        # ack/expiry/dismiss tombstones for quality counts.
        # Re-rating changes it, same rating is unchanged; other
        # owners see not-found, existence never leaks.
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        if rating not in QUEUE_ANSWER_RATINGS:
            return {"ok": False,
                    "error": "dialogue_answer_rating_invalid",
                    "answer_ratings": list(QUEUE_ANSWER_RATINGS),
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id
                        and r.get("owner_sha256")
                        and isinstance(owner_id, str)
                        and r["owner_sha256"]
                        == _owner_digest(owner_id)), None)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            if row["state"] != "completed":
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_answer_not_rateable",
                        "state": row["state"],
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            previous = row.get("answer_rating") or None
            if previous == rating:
                return {"ok": True, "dialogue_id": row["id"],
                        "state": "completed",
                        "answer_rating": rating,
                        "previous_rating": previous,
                        "unchanged": True,
                        "answer_rated_at": row.get("answer_rated_at"),
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False, "deployed": False}
            row["answer_rating"] = rating
            row["answer_rated_at"] = now
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "completed",
                    "answer_rating": rating,
                    "previous_rating": previous,
                    "unchanged": False,
                    "answer_rated_at": now,
                    "rating_retained_after_ack": True,
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}

    def set_bookmark_completed(self, dialogue_id, action,
                               owner_id=DEFAULT_OWNER, now=None):
        # Owner answer bookmark (gap 2): explicit, bounded
        # retention of own completed answers past the TTL.
        # Other owners see not-found; bookmarking never copies
        # the answer elsewhere and never wires the engine.
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        if action not in QUEUE_BOOKMARK_ACTIONS:
            return {"ok": False,
                    "error": "dialogue_bookmark_action_invalid",
                    "bookmark_actions":
                        list(QUEUE_BOOKMARK_ACTIONS),
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id
                        and r.get("owner_sha256")
                        and isinstance(owner_id, str)
                        and r["owner_sha256"]
                        == _owner_digest(owner_id)), None)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            if row["state"] != "completed":
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_answer_not_bookmarkable",
                        "state": row["state"],
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            bookmarked = bool(row.get("answer_bookmarked_at"))
            want = action == "bookmark"
            total = sum(
                1 for r in self._rows
                if r["state"] == "completed"
                and r.get("answer_bookmarked_at")
                and r["owner_sha256"] == row["owner_sha256"])
            if want == bookmarked:
                return {"ok": True, "dialogue_id": row["id"],
                        "state": "completed",
                        "answer_bookmarked": bookmarked,
                        "answer_bookmarked_at":
                            row.get("answer_bookmarked_at") or None,
                        "bookmarked_own_total": total,
                        "bookmark_limit_per_owner":
                            QUEUE_MAX_BOOKMARKED_PER_OWNER,
                        "unchanged": True,
                        "bookmark_is_engine": False,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False, "deployed": False}
            if want and total >= QUEUE_MAX_BOOKMARKED_PER_OWNER:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_bookmark_limit_reached",
                        "bookmarked_own_total": total,
                        "bookmark_limit_per_owner":
                            QUEUE_MAX_BOOKMARKED_PER_OWNER,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            row["answer_bookmarked_at"] = now if want else 0
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "completed",
                    "answer_bookmarked": want,
                    "answer_bookmarked_at": now if want else None,
                    "bookmarked_own_total":
                        total + (1 if want else -1),
                    "bookmark_limit_per_owner":
                        QUEUE_MAX_BOOKMARKED_PER_OWNER,
                    "unchanged": False,
                    "answer_retention_state": (
                        "bookmarked_retained_named" if want
                        else "expires_named"),
                    "bookmark_is_engine": False,
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}

    def follow_up_completed(self, dialogue_id, text,
                            owner_id=DEFAULT_OWNER,
                            idempotency_key=None, now=None):
        # Owner follow-up (gap 2): only the owner's own completed
        # answer can be followed up; other owners see not-found.
        # The child is a fresh pending row inheriting intent/
        # target/role/tier, linked by parent id only -- the parent
        # answer text is never copied in, and the parent stays
        # completed until ack/expiry. Depth-capped, quota-checked
        # like enqueue, idempotent per owner when a key is given.
        dialogue_id = (dialogue_id or "").strip()
        text = (text or "").strip()
        key = (idempotency_key or "").strip() or None
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "queued": False, "executed": False,
                    "answer": None, "engine_wired": False,
                    "sellable": 0, "charging": False}
        if not text or len(text) > MAX_CHARS:
            return {"ok": False, "error": "input_text_required",
                    "queued": False, "executed": False,
                    "answer": None, "engine_wired": False,
                    "sellable": 0, "charging": False}
        if key is not None and not _IDEMPOTENCY_RE.match(key):
            return {"ok": False, "error": "invalid_idempotency_key",
                    "queued": False, "executed": False,
                    "answer": None, "engine_wired": False,
                    "sellable": 0, "charging": False}
        now = int(_time.time()) if now is None else int(now)
        digest = _hashlib.sha256(text.encode()).hexdigest()
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            parent = next((r for r in self._rows
                           if r["id"] == dialogue_id
                           and r.get("owner_sha256")
                           and isinstance(owner_id, str)
                           and r["owner_sha256"]
                           == _owner_digest(owner_id)), None)
            if parent is None:
                self._rows = snapshot
                return {"ok": False, "error": "dialogue_not_found",
                        "queued": False, "executed": False,
                        "answer": None, "engine_wired": False,
                        "sellable": 0, "charging": False}
            if parent["state"] != "completed":
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_followup_not_completed",
                        "state": parent["state"], "queued": False,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            depth = parent.get("followup_depth", 0) + 1
            if depth > QUEUE_MAX_FOLLOWUP_DEPTH:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_followup_depth_limit",
                        "followup_depth": parent.get(
                            "followup_depth", 0),
                        "max_followup_depth":
                            QUEUE_MAX_FOLLOWUP_DEPTH,
                        "queued": False, "executed": False,
                        "answer": None, "engine_wired": False,
                        "sellable": 0, "charging": False}
            owner_digest = parent["owner_sha256"]
            if key is not None:
                for row in self._rows:
                    if row["idempotency_key"] == key \
                            and row.get("owner_sha256", "") \
                            == owner_digest:
                        if row["text_sha256"] != digest \
                                or row.get("parent_dialogue_id") \
                                != dialogue_id:
                            self._rows = snapshot
                            return {"ok": False, "queued": False,
                                    "error":
                                        "idempotency_key_conflict",
                                    "executed": False,
                                    "answer": None,
                                    "engine_wired": False,
                                    "sellable": 0, "charging": False}
                        out = self._public(row, duplicate=True)
                        out.update({"followup": True,
                                    "parent_state_kept": "completed"})
                        return out
            owner_pending = sum(
                1 for r in self._rows
                if r["state"] in ("pending", "claimed")
                and r.get("owner_sha256", "") == owner_digest)
            if owner_pending >= QUEUE_MAX_PENDING_PER_OWNER:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_owner_queue_full",
                        "queued": False, "executed": False,
                        "answer": None, "engine_wired": False,
                        "max_pending_per_owner":
                            QUEUE_MAX_PENDING_PER_OWNER,
                        "sellable": 0, "charging": False}
            pending = sum(1 for r in self._rows
                          if r["state"] in ("pending", "claimed"))
            if pending >= QUEUE_MAX_PENDING:
                self._rows = snapshot
                return {"ok": False, "error": "dialogue_queue_full",
                        "queued": False, "executed": False,
                        "answer": None, "engine_wired": False,
                        "sellable": 0, "charging": False}
            row = {"id": "dlg_" + _secrets.token_hex(16),
                   "intent": parent["intent"], "text": text,
                   "target": parent["target"],
                   "role": parent["role"], "tier": parent["tier"],
                   "state": "pending", "created_at": now,
                   "idempotency_key": key, "text_sha256": digest,
                   "owner_sha256": owner_digest, "attempts": 0,
                   "claim_token_sha256": "",
                   "claim_expires_at": 0, "claim_renewals": 0,
                   "answer": "", "answer_sha256": "",
                   "completed_at": 0, "edited_at": 0,
                   "edit_count": 0, "boosted_at": 0,
                   "parent_dialogue_id": dialogue_id,
                   "followup_depth": depth}
            self._rows.append(row)
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "queued": False, "executed": False,
                        "answer": None, "engine_wired": False,
                        "sellable": 0, "charging": False}
            out = self._public(row, duplicate=False)
            out.update({"followup": True,
                        "parent_state_kept": "completed",
                        "parent_answer_copied": False,
                        "max_followup_depth":
                            QUEUE_MAX_FOLLOWUP_DEPTH})
            return out

    def dismiss_terminal(self, dialogue_id, owner_id=DEFAULT_OWNER,
                         now=None):
        # Owner terminal acknowledgement (gap 2): failed/expired
        # rows were owner-visible but could never be cleared, so
        # the terminal list only grew until tombstone pruning.
        # Dismissing moves the row to a dismissed tombstone: the
        # hash/idempotency record stays (same key never revives),
        # text stays scrubbed, other owners see not-found.
        dialogue_id = (dialogue_id or "").strip()
        if not _DIALOGUE_ID_RE.match(dialogue_id):
            return {"ok": False, "error": "invalid_dialogue_id",
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False}
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            snapshot = [dict(r) for r in self._rows]
            self._sweep_expired_locked(now)
            row = next((r for r in self._rows
                        if r["id"] == dialogue_id
                        and r.get("owner_sha256")
                        and isinstance(owner_id, str)
                        and r["owner_sha256"]
                        == _owner_digest(owner_id)), None)
            if row is None:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_not_found",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            if row["state"] == "dismissed":
                return {"ok": True, "dialogue_id": row["id"],
                        "state": "dismissed", "unchanged": True,
                        "terminal_dismissed": True,
                        "text_scrubbed": True,
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False, "deployed": False}
            if row["state"] not in ("failed", "expired"):
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_state_not_dismissable",
                        "state": row["state"],
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            previous = row["state"]
            row["state"] = "dismissed"
            row["text"] = ""
            row["answer"] = ""
            row["claim_token_sha256"] = ""
            row["claim_expires_at"] = 0
            self._prune_cancelled_locked()
            try:
                self._save_locked()
            except Exception:
                self._rows = snapshot
                return {"ok": False,
                        "error": "dialogue_queue_write_failed",
                        "executed": False, "answer": None,
                        "engine_wired": False, "sellable": 0,
                        "charging": False}
            return {"ok": True, "dialogue_id": row["id"],
                    "state": "dismissed",
                    "previous_state": previous,
                    "terminal_dismissed": True,
                    "text_scrubbed": True,
                    "executed": False, "answer": None,
                    "engine_wired": False, "sellable": 0,
                    "charging": False, "deployed": False}

    def status(self, now=None):
        now = int(_time.time()) if now is None else int(now)
        with self._lock:
            if self._sweep_expired_locked(now):
                try:
                    self._save_locked()
                except Exception:
                    pass  # text already scrubbed in memory; next
                    # successful save persists the tombstone
            pending = sum(1 for r in self._rows
                          if r["state"] == "pending")
            cancelled = sum(1 for r in self._rows
                            if r["state"] == "cancelled")
            expired = sum(1 for r in self._rows
                          if r["state"] == "expired")
            claimed = sum(1 for r in self._rows
                          if r["state"] == "claimed")
            failed = sum(1 for r in self._rows
                         if r["state"] == "failed")
            completed = sum(1 for r in self._rows
                            if r["state"] == "completed")
            acknowledged = sum(1 for r in self._rows
                               if r["state"] == "acknowledged")
            dismissed = sum(1 for r in self._rows
                            if r["state"] == "dismissed")
            legacy_unowned = sum(
                1 for r in self._rows if not r.get("owner_sha256"))
            # Queue health (skeleton gap 2): oldest pending wait is
            # named-empty when none, never fabricated; claimed lease
            # soonest expiry shows stuck-worker risk without text.
            _pend = [r["created_at"] for r in self._rows
                     if r["state"] == "pending"]
            _claim_exp = [r.get("claim_expires_at") for r in self._rows
                          if r["state"] == "claimed"
                          and r.get("claim_expires_at")]
            oldest_pending = min(_pend) if _pend else None
            soonest_claim_expiry = (min(_claim_exp)
                                    if _claim_exp else None)
            _done_exp = [r["completed_at"]
                         + QUEUE_COMPLETED_TTL_SECONDS
                         for r in self._rows
                         if r["state"] == "completed"
                         and r.get("completed_at")
                         and not r.get("answer_bookmarked_at")]
            soonest_answer_expiry = (min(_done_exp)
                                     if _done_exp else None)
            answers_expiring_24h = sum(
                1 for x in _done_exp if x - now <= 24 * 3600)
            # Anonymous per-owner quota distribution (gap 2):
            # counts only, owner digests never leave the queue.
            _by_owner = {}
            for r in self._rows:
                if r["state"] in ("pending", "claimed") \
                        and r.get("owner_sha256"):
                    _by_owner[r["owner_sha256"]] = \
                        _by_owner.get(r["owner_sha256"], 0) + 1
            _owner_counts = list(_by_owner.values())
        return {"engine_wired": False, "answer": None,
                "pending_total": pending, "cancelled_total": cancelled,
                "expired_total": expired, "claimed_total": claimed,
                "failed_total": failed,
                "completed_total": completed,
                "acknowledged_total": acknowledged,
                "dismissed_total": dismissed,
                "max_answer_chars": QUEUE_MAX_ANSWER_CHARS,
                "completed_ttl_seconds":
                    QUEUE_COMPLETED_TTL_SECONDS,
                "claim_lease_seconds": QUEUE_CLAIM_LEASE_SECONDS,
                "max_claim_renewals": QUEUE_MAX_CLAIM_RENEWALS,
                "max_attempts": QUEUE_MAX_ATTEMPTS,
                "pending_ttl_seconds": QUEUE_PENDING_TTL_SECONDS,
                "expired_text_scrubbed": True,
                "owner_bound": True,
                "legacy_unowned_total": legacy_unowned,
                "oldest_pending_created_at": oldest_pending,
                "oldest_pending_age_seconds": (
                    max(0, now - oldest_pending)
                    if oldest_pending is not None else None),
                "oldest_pending_named_empty": (
                    "named_empty_no_pending_dialogue"
                    if oldest_pending is None else None),
                "soonest_claim_expires_at": soonest_claim_expiry,
                "soonest_completed_answer_expires_at":
                    soonest_answer_expiry,
                "completed_expiring_within_24h_total":
                    answers_expiring_24h,
                "completed_answer_named_empty": (
                    "named_empty_no_completed_answer"
                    if soonest_answer_expiry is None else None),
                "max_pending": QUEUE_MAX_PENDING,
                "max_pending_per_owner":
                    QUEUE_MAX_PENDING_PER_OWNER,
                "owners_with_pending_total": len(_owner_counts),
                "max_owner_pending_total": (
                    max(_owner_counts) if _owner_counts else 0),
                "owners_near_limit_total": sum(
                    1 for x in _owner_counts
                    if QUEUE_MAX_PENDING_PER_OWNER * 9 // 10
                    <= x < QUEUE_MAX_PENDING_PER_OWNER),
                "owners_at_limit_total": sum(
                    1 for x in _owner_counts
                    if x >= QUEUE_MAX_PENDING_PER_OWNER),
                "owner_quota_identities_included": False,
                "answer_ratings": list(QUEUE_ANSWER_RATINGS),
                "answer_rating_helpful_total": sum(
                    1 for r in self._rows
                    if r.get("answer_rating") == "helpful"),
                "answer_rating_not_helpful_total": sum(
                    1 for r in self._rows
                    if r.get("answer_rating") == "not_helpful"),
                "answer_rated_total": sum(
                    1 for r in self._rows
                    if r.get("answer_rating")),
                "completed_unrated_total": sum(
                    1 for r in self._rows
                    if r["state"] == "completed"
                    and not r.get("answer_rating")),
                "answer_rating_named_empty": (
                    None if any(r.get("answer_rating")
                                for r in self._rows)
                    else "named_empty_no_answer_rating"),
                "answer_rating_is_engine": False,
                "bookmarked_answer_total": sum(
                    1 for r in self._rows
                    if r["state"] == "completed"
                    and r.get("answer_bookmarked_at")),
                "bookmark_limit_per_owner":
                    QUEUE_MAX_BOOKMARKED_PER_OWNER,
                "bookmark_named_empty": (
                    None if any(
                        r.get("answer_bookmarked_at")
                        for r in self._rows)
                    else "named_empty_no_bookmarked_answer"),
                "bookmark_is_engine": False,
                "followup_total": sum(
                    1 for r in self._rows
                    if r.get("parent_dialogue_id")),
                "followup_pending_total": sum(
                    1 for r in self._rows
                    if r.get("parent_dialogue_id")
                    and r["state"] in ("pending", "claimed")),
                "max_followup_depth": QUEUE_MAX_FOLLOWUP_DEPTH,
                "followup_named_empty": (
                    None if any(r.get("parent_dialogue_id")
                                for r in self._rows)
                    else "named_empty_no_followup_dialogue"),
                "followup_is_engine": False,
                "boosted_pending_total": sum(
                    1 for r in self._rows
                    if r["state"] == "pending"
                    and r.get("boosted_at")),
                "boost_limit_per_owner": 1,
                "boost_scope": "owner_queue_only",
                "claim_order":
                    "owner_round_robin_active_rank_then_created",
                "pending_owners_total": len({
                    (r.get("owner_sha256") or "legacy:" + r["id"])
                    for r in self._rows
                    if r["state"] == "pending"}),
                "max_cancelled_tombstones": QUEUE_MAX_CANCELLED,
                "cancelled_text_scrubbed": True,
                "durable": self._path is not None,
                "persistence_mode": ("file_0600" if self._path
                                     else "memory_sample"),
                "audit_records_text": False,
                "blocker": "dialogue_engine_not_wired",
                "sellable": 0, "charging": False, "deployed": False}
