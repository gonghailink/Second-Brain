"""同意门条款样机 v0 (batch14).

口径来源: 2026-12-19 定版 — 强制使用条款十二条大白话+正式版并存(正式版为准)、
同意留痕、重大变更重新同意、数据主权不因条款打折、行业聚合逐类明确同意默认关
可撤回、最小群50暂定可调、加噪声延迟一周期、法律审核前不部署上线。
本样机只验证同意状态机与闸门逻辑, 未部署, 条款文本为占位摘要非法律文本。
"""
from __future__ import annotations

import hashlib
import json
import time
from dataclasses import dataclass, field

# 大白话十二条(占位摘要, 正式版为准, 待法律审核)
PLAIN_TERMS_V1 = [
    "你的数据是你的, 平台默认不看不筛, 管理员也看不到你的原始数据",
    "钥匙存你自己层, 不进平台总线",
    "一邮箱一账号, 不许养号绕封",
    "违规梯队: 警告→限流/关高级开关→冻结只读→封号, 可申诉",
    "行业聚合只有你逐类点头才参加, 默认关, 随时可撤",
    "聚合最小群50人, 加噪声, 延迟一周期, 不出个人数据",
    "合理复用不是盗取, 不碰你的客户与个人信息",
    "保存接口可存你自己的GitHub私仓或网盘, 平台盲存",
    "开关分免费/会员/平台三档, 管理员全功能直通",
    "第三方AI标明身份, 可见范围你划定, 可移除",
    "条款重大变更重新征求同意, 不同意可导出并删除数据",
    "大白话与正式版不一致时以正式版为准",
]

OPTIONAL_CATEGORIES = (
    "industry_aggregate",   # 行业聚合(逐类同意的父开关)
    "matrix_social",        # 多AI会议
    "own_key_model",        # 自带Key模型入群
    "external_save",        # 保存到外部私仓/网盘
)

MIN_COHORT = 50  # 暂定可调


@dataclass
class ConsentRecord:
    user_id: str
    terms_version: str
    mandatory_accepted: bool = False
    optional: dict = field(default_factory=lambda: {c: False for c in OPTIONAL_CATEGORIES})
    aggregate_categories: set = field(default_factory=set)
    audit: list = field(default_factory=list)

    def _log(self, action, detail=""):
        prev = self.audit[-1]["hash"] if self.audit else "GENESIS"
        entry = {"ts": time.time(), "action": action, "detail": detail, "prev": prev}
        entry["hash"] = hashlib.sha256(
            json.dumps(entry, sort_keys=True, ensure_ascii=False).encode()
        ).hexdigest()
        self.audit.append(entry)


class ConsentGate:
    def __init__(self, terms_version="v1", legal_reviewed=False, min_cohort=MIN_COHORT):
        self.terms_version = terms_version
        self.legal_reviewed = legal_reviewed
        self.min_cohort = min_cohort
        self.records: dict[str, ConsentRecord] = {}

    # --- 上线闸: 未过法律审核不许生产部署 ---
    def production_ready(self):
        return self.legal_reviewed

    def register(self, user_id):
        if user_id in self.records:
            raise ValueError("duplicate user")
        rec = ConsentRecord(user_id=user_id, terms_version=self.terms_version)
        rec._log("register")
        self.records[user_id] = rec
        return rec

    def accept_mandatory(self, user_id, version=None):
        rec = self._get(user_id)
        if version is not None and version != self.terms_version:
            raise ValueError("terms version mismatch: must read current version")
        rec.mandatory_accepted = True
        rec.terms_version = self.terms_version
        rec._log("accept_mandatory", self.terms_version)

    def set_optional(self, user_id, category, granted: bool):
        rec = self._get(user_id)
        if not rec.mandatory_accepted:
            raise PermissionError("mandatory terms not accepted")
        if category not in OPTIONAL_CATEGORIES:
            raise ValueError(f"unknown category {category}")
        rec.optional[category] = bool(granted)
        if category == "industry_aggregate" and not granted:
            rec.aggregate_categories.clear()  # 撤父开关连带清逐类
        rec._log("set_optional", f"{category}={granted}")

    def set_aggregate_category(self, user_id, category, granted: bool):
        rec = self._get(user_id)
        if not rec.optional["industry_aggregate"]:
            raise PermissionError("industry_aggregate parent consent off (default off)")
        (rec.aggregate_categories.add if granted else rec.aggregate_categories.discard)(category)
        rec._log("set_aggregate_category", f"{category}={granted}")

    def revoke_all_optional(self, user_id):
        rec = self._get(user_id)
        for c in OPTIONAL_CATEGORIES:
            rec.optional[c] = False
        rec.aggregate_categories.clear()
        rec._log("revoke_all_optional")

    # --- 重大变更: 版本升级后旧同意失效, 须重新同意 ---
    def bump_terms(self, new_version):
        self.terms_version = new_version
        for rec in self.records.values():
            if rec.mandatory_accepted:
                rec.mandatory_accepted = False
                rec._log("terms_bumped_reconsent_required", new_version)

    def can_use(self, user_id):
        rec = self.records.get(user_id)
        return bool(rec and rec.mandatory_accepted and rec.terms_version == self.terms_version)

    # --- 聚合闸: 逐类同意人数 >= 最小群才出聚合 ---
    def aggregate_eligible(self, category):
        n = sum(
            1 for r in self.records.values()
            if r.optional["industry_aggregate"] and category in r.aggregate_categories
        )
        return {"category": category, "consented": n, "min_cohort": self.min_cohort,
                "eligible": n >= self.min_cohort, "noise": True, "delay_cycles": 1}

    # --- 数据主权: 管理员不可看他人原始数据 ---
    def admin_can_view_raw(self, admin_id, target_user_id):
        return admin_id == target_user_id

    def verify_audit(self, user_id):
        rec = self._get(user_id)
        prev = "GENESIS"
        for e in rec.audit:
            if e["prev"] != prev:
                return False
            body = {k: e[k] for k in ("ts", "action", "detail", "prev")}
            if hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest() != e["hash"]:
                return False
            prev = e["hash"]
        return True

    def _get(self, user_id):
        if user_id not in self.records:
            raise KeyError(user_id)
        return self.records[user_id]


if __name__ == "__main__":
    gate = ConsentGate()
    print(f"terms={len(PLAIN_TERMS_V1)}条 production_ready={gate.production_ready()} (法律审核未过, 不部署)")
    gate.register("u1")
    print("未同意可用:", gate.can_use("u1"))
    gate.accept_mandatory("u1")
    print("同意后可用:", gate.can_use("u1"), "可选默认:", gate.records["u1"].optional)
    print("聚合闸:", gate.aggregate_eligible("retail"))
