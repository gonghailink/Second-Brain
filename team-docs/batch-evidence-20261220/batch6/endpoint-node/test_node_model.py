import unittest
from datetime import datetime, timezone, timedelta
from node_model import EndpointNode

class T(unittest.TestCase):
    def mk(self, **kw):
        d=dict(owner_id="usr-1", kind="device", display_name="客厅灯"); d.update(kw); return EndpointNode(**d)
    def test_valid(self): self.assertEqual(self.mk().validate(), [])
    def test_bad_kind(self): self.assertTrue(self.mk(kind="alien").validate())
    def test_key_value_rejected(self): self.assertTrue(self.mk(key_ref="sk-abc123").validate())
    def test_heartbeat_estop_blocks(self):
        n=self.mk(permission_tier="approval"); self.assertTrue(n.heartbeat())
        self.assertTrue(n.can_execute(irreversible=True))
        n.estop("用户急停"); self.assertFalse(n.can_execute(irreversible=False))
        self.assertFalse(n.heartbeat())
    def test_estop_clear_needs_owner(self):
        n=self.mk(); n.estop("x"); self.assertFalse(n.clear_estop(False)); self.assertTrue(n.clear_estop(True))
    def test_revoke_terminal(self):
        n=self.mk(); n.revoke(); self.assertFalse(n.heartbeat()); self.assertFalse(n.estop("x"))
    def test_offline_expiry(self):
        n=self.mk(); old=datetime.now(timezone.utc)-timedelta(hours=73); n.heartbeat(old)
        self.assertTrue(n.is_expired())
    def test_read_only_cannot_execute(self):
        n=self.mk(); n.heartbeat(); self.assertFalse(n.can_execute(irreversible=False))

if __name__=="__main__": unittest.main(verbosity=2)
