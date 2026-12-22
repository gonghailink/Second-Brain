"""协同聊天骨架核心（SOCK-10）：接口/功能/权限，UI 最后统一贴。
定版口径（2026-12-20 蓝图682）：一门四面聊天/通讯/办公/账本+五灯，
统一事件层走 gw 总线；现行 2 分钟轮询、非真实时，不得冒充实时；
事件层禁逐事件写 D1（逐哨封顶 1000 行/日），故落账走批量 flush。
确定性代码，0 模型跳。骨架跑通 != 整枝：未部署、未接 UI、未接总线。
"""
from dataclasses import dataclass, field

REALTIME_TIER = "poll_2min"          # 现行轮询，非真实时
POLL_INTERVAL_SEC = 120
PRESENCE_TTL_SEC = 180               # 心跳新鲜窗（逻辑时钟注入）
DAILY_D1_ROW_CAP = 1000              # 逐哨封顶
ROLES = ("member", "admin", "third_party_ai")
SWITCH_WORDS = ("开工", "接上", "交付", "销账")
LIGHTS = ("green", "yellow", "red")


class GateError(Exception):
    pass


@dataclass
class Message:
    seq: int
    channel_id: str
    author_id: str
    author_role: str
    body: str
    switch_word: str = ""
    reply_to: int = 0
    idempotency_key: str = ""


@dataclass
class Channel:
    channel_id: str
    title: str
    creator_id: str
    members: set = field(default_factory=set)
    messages: list = field(default_factory=list)
    presence: dict = field(default_factory=dict)   # member_id -> last_heartbeat
    audit: list = field(default_factory=list)


class CollabChat:
    """骨架接口面：UI 只调这些接口，不改核心。"""

    def __init__(self):
        self.channels = {}
        self._seq = 0
        self._seen_keys = {}        # idempotency_key -> seq
        self._pending_rows = 0      # 待批量落账行数（禁逐事件写 D1）

    # --- 功能 ---
    def create_channel(self, creator_id, creator_role, title):
        if creator_role not in ("member", "admin"):
            raise GateError("第三方 AI 不可建频道（受限）")
        if not title:
            raise GateError("频道须有标题")
        cid = f"ch-{len(self.channels) + 1}"
        ch = Channel(cid, title, creator_id, members={creator_id})
        ch.audit.append(("create", creator_id))
        self.channels[cid] = ch
        return cid

    def join(self, cid, member_id, role):
        if role not in ROLES:
            raise GateError(f"未知角色 {role}")
        ch = self.channels[cid]
        ch.members.add(member_id)
        ch.audit.append(("join", member_id, role))
        return sorted(ch.members)

    def leave(self, cid, member_id):
        ch = self.channels[cid]
        ch.members.discard(member_id)
        ch.presence.pop(member_id, None)
        ch.audit.append(("leave", member_id))
        return sorted(ch.members)

    def post(self, cid, author_id, author_role, body,
             switch_word="", reply_to=0, idempotency_key=""):
        ch = self.channels[cid]
        if author_id not in ch.members:
            raise GateError("非成员不可发言（管理员同路，无后门）")
        if author_role == "third_party_ai" and not body.startswith("[第三方AI]"):
            raise GateError("第三方 AI 发言须带身份标")
        if switch_word and switch_word not in SWITCH_WORDS:
            raise GateError(f"未知开关词 {switch_word}")
        if not body:
            raise GateError("消息不可空")
        if idempotency_key and idempotency_key in self._seen_keys:
            return self._seen_keys[idempotency_key]   # 幂等：重复投递不重记
        self._seq += 1
        msg = Message(self._seq, cid, author_id, author_role, body,
                      switch_word, reply_to, idempotency_key)
        ch.messages.append(msg)
        if idempotency_key:
            self._seen_keys[idempotency_key] = self._seq
        self._pending_rows += 1
        ch.audit.append(("post", self._seq, author_id, switch_word))
        return self._seq

    def poll(self, cid, reader_id, since_seq=0, limit=50):
        """2 分钟轮询取增量：返回 (messages, next_cursor, tier)。"""
        ch = self.channels[cid]
        if reader_id not in ch.members:
            raise GateError("非成员不可读")
        out = [m for m in ch.messages if m.seq > since_seq][:limit]
        cursor = out[-1].seq if out else since_seq
        return out, cursor, REALTIME_TIER

    def heartbeat(self, cid, member_id, now):
        ch = self.channels[cid]
        if member_id not in ch.members:
            raise GateError("非成员不可打心跳")
        ch.presence[member_id] = now
        return member_id

    def status_light(self, cid, now):
        """五灯简化判读：有新鲜心跳绿、全过期黄、无心跳红。"""
        ch = self.channels[cid]
        if not ch.presence:
            return "red"
        if any(now - t <= PRESENCE_TTL_SEC for t in ch.presence.values()):
            return "green"
        return "yellow"

    def flush_batch(self, max_rows=DAILY_D1_ROW_CAP):
        """批量落账：一次 flush 至多封顶行数，余量留待下一批。"""
        flushed = min(self._pending_rows, max_rows)
        self._pending_rows -= flushed
        return flushed, self._pending_rows

    def audit_log(self, cid):
        return list(self.channels[cid].audit)
