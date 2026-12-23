"""UI统一接扩20:一副面孔接20栏目骨架,UI只调白名单接口不改核心。
骨架源=second-brain仓 docs/skeleton 保存版。危险管理动作不进UI白名单。"""
import importlib.util, pathlib, types
_HERE = pathlib.Path(__file__).resolve().parent
REPO = _HERE.parent / "skeleton" if (_HERE.parent / "skeleton").is_dir() else pathlib.Path.home() / "workspace/repos/second-brain/docs/skeleton"
def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, REPO / rel)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
# 栏目 -> (模块文件, 类名或None=模块函数, UI白名单)
SPEC = {
 "admin-superset": ("admin-superset-skeleton/admin_superset.py","AdminSuperset",{"can_use","superset_check","audit_log"}),
 "audit": ("audit-skeleton/audit.py","AuditLog",{"query","verify_chain","audit_log"}),
 "auth": ("auth-skeleton/auth_skeleton.py","AuthSkeleton",{"register","login","verify_session","logout","authorize","audit_log"}),
 "backup": ("backup-skeleton/backup.py","BackupSkeleton",{"verify_readback","keep2_plan","audit_log"}),
 "brain-article": ("brain-article-skeleton/brain_article.py","BrainArticleSkeleton",{"navigate","read","audit_log"}),
 "call-placeholder": ("call-placeholder-skeleton/call_placeholder.py","CallPlaceholder",{"placeholder","audit_log"}),
 "chart": ("chart-skeleton/chart.py","ChartSkeleton",{"add_source","render","set_pref"}),
 "collab-chat": ("collab-chat-skeleton/collab_chat.py","CollabChat",{"create_channel","join","leave","post","poll","heartbeat","status_light","audit_log"}),
 "collection": ("collection-skeleton/collection.py","CollectionSkeleton",{"catalogue","audit_log"}),
 "data-sale": ("data-sale-skeleton/data_sale_skeleton.py",None,{"catalogue","sellable_gate","attribution"}),
 "developer-ecosystem": ("developer-ecosystem-skeleton/developer_ecosystem.py","DeveloperEcosystem",{"apply","call_interface"}),
 "erp": ("erp-skeleton/erp.py","ErpWorkOrders",{"create","assign","advance","approve","reject","audit_log"}),
 "guanshi": ("guanshi-skeleton/guanshi.py","GuanshiSkeleton",{"ask","audit_log"}),
 "health": ("health-skeleton/health.py","Health",{"check","audit_log"}),
 "junshi": ("junshi-skeleton/junshi.py","JunshiSkeleton",{"assess","audit_log"}),
 "matrix-social": ("matrix-social-skeleton/matrix_social.py","MatrixSocial",{"create_group","add_member","remove_member","post","audit_log"}),
 "membership-switch": ("membership-switch-skeleton/membership_switch.py","Membership",{"can_use"}),
 "notification": ("notification-skeleton/notification.py","NotificationSkeleton",{"notify","list_inbox","ack","unread","set_pref","audit_log"}),
 "semantic-column": ("semantic-column-skeleton/semantic_skeleton.py",None,{"search"}),
 "user-data-sovereignty": ("user-data-sovereignty-skeleton/sovereignty.py","Sovereignty",{"put","read_raw","export","set_consent","aggregate","audit_log"}),
}
class UnifiedUI20:
    def __init__(self):
        self.sockets = {}
        for col,(rel,cls,allowed) in SPEC.items():
            m = _load("sk_"+col.replace("-","_"), rel)
            obj = getattr(m,cls)() if cls else m
            missing = [a for a in allowed if not hasattr(obj,a)]
            if missing: raise AttributeError(f"{col} 白名单接口不存在 {missing}")
            self.sockets[col] = (obj, set(allowed))
    def call(self, column, method, *a, **kw):
        if column not in self.sockets: raise KeyError(f"未知栏目 {column}")
        obj, allowed = self.sockets[column]
        if method not in allowed: raise PermissionError(f"UI不可调 {column}.{method}")
        return getattr(obj, method)(*a, **kw)
    def columns(self): return sorted(self.sockets)
    def whitelist(self): return {c: sorted(a) for c,(_,a) in sorted(self.sockets.items())}
