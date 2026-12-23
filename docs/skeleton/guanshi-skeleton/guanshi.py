"""观势骨架：大脑唯一问答接口的接口/功能/权限，UI 后贴，未部署。
定版口径：观势团队内部永不公开；55B 只筛选、席位判定、判官在内、
掌舵人终裁；八维照法——三角对账（>=3 独立源）、查基线、
缺信号当证据、判定只落过/不过/待补。数据经总线供给，
本骨架只收供给面来源，不直连、不另开钥匙。"""

VERDICTS = ("过", "不过", "待补")
ACTORS = ("team", "admin")  # admin=掌舵人管理员同路亲用，无后门简化版
STANCES = ("support", "oppose", "neutral")


class GuanshiSkeleton:
    def __init__(self):
        self.audit = []

    def ask(self, actor, question, sources, seat_verdict=None,
            screening=None, expected_signals=()):
        # 权限：团队内部 + 管理员同路；公共/厂商/普通用户面拒绝
        if actor not in ACTORS:
            raise PermissionError("观势团队内部不公开：外部面拒绝")
        if not question or not str(question).strip():
            raise ValueError("问题为空")
        # 55B 只筛选：筛选件带终判即越权拒绝，不以筛选代席位判定
        if screening is not None and screening.get("final_verdict"):
            raise ValueError("55B 只筛选不判定：终判须席位出")
        sources = list(sources or [])
        for s in sources:
            if not s.get("source") or "freshness" not in s:
                raise ValueError("来源须带来源+新鲜度，无标签按幻觉")
            if s.get("stance") not in STANCES:
                raise ValueError("来源须带立场 support/oppose/neutral")
        independent = {s.get("independence") or s["source"] for s in sources}
        stale = sum(1 for s in sources if s["freshness"] == "stale")
        present = {s.get("signal") for s in sources if s.get("signal")}
        missing = [e for e in expected_signals if e not in present]
        if seat_verdict is not None and seat_verdict not in VERDICTS:
            raise ValueError("席位判定只落过/不过/待补")
        # 八维闸：独立源不足三路 / 全 stale / 缺预期信号 / 无席位判定
        # 任一命中只落待补，不拿单源、旧数、筛选结果下结论
        reasons = []
        if len(independent) < 3:
            reasons.append("独立源不足三路，三角对账未成")
        if sources and stale == len(sources):
            reasons.append("来源全 stale，不拿旧数下结论")
        if missing:
            reasons.append("缺预期信号当证据：" + ",".join(missing))
        if seat_verdict is None:
            reasons.append("待席位判定（55B 筛选不代判）")
        verdict = "待补" if reasons else seat_verdict
        out = {
            "question": question,
            "verdict": verdict,
            "independent_sources": len(independent),
            "sources": len(sources),
            "stale": stale,
            "missing_signals": missing,
            "screening_only": screening is not None,
            "seat_verdict": seat_verdict,
            "helmsman_final": "pending",
            "reasons": reasons,
        }
        self.audit.append(out)
        return out

    def audit_log(self):
        return list(self.audit)
