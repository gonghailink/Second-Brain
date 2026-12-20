"""母体接线一: organs wired through one bus, switch-gated, audited.
Local prototype, undeployed. No credentials, no production bus."""
import hashlib, time

ORGANS={"cockpit_pref","switch_family","matrix_social","user_data_save","industry_aggregate","compute_meter","kb_node","vendor_onboard"}
SWITCHES={"cockpit_pref":"mother_basic","switch_family":"mother_basic","matrix_social":"matrix_social","user_data_save":"save_interface","industry_aggregate":"industry_aggregate","compute_meter":"compute","kb_node":"kb_node","vendor_onboard":"vendor"}
DEFAULT_ON={"mother_basic","save_interface"}  # matrix etc default off

class WireError(Exception): pass

class MotherWire:
    def __init__(self):
        self.handlers={}; self.switches=dict((k,k in DEFAULT_ON) for k in set(SWITCHES.values()))
        self.audit=[]; self.seq=0
    def register(self,organ,handler):
        if organ not in ORGANS: raise WireError("unknown organ")
        if organ in self.handlers: raise WireError("duplicate organ wiring")
        self.handlers[organ]=handler; return organ
    def set_switch(self,name,on,actor_role):
        if name not in self.switches: raise WireError("unknown switch")
        if actor_role!="platform" and name!="mother_basic": raise WireError("platform holds switch")
        self.switches[name]=bool(on); self._audit("switch",name,actor_role,{"on":bool(on)})
    def _audit(self,kind,target,actor,meta):
        self.seq+=1; self.audit.append({"seq":self.seq,"ts":int(time.time()),"kind":kind,"target":target,"actor":actor,"meta":meta})
    def call(self,organ,action,payload=None,actor="user",role="user"):
        payload=payload or {}
        if organ not in self.handlers: raise WireError("organ not wired")
        # secret values never cross bus
        for k,v in payload.items():
            if any(s in k.lower() for s in ("api_key","secret","password","token_value")):
                raise WireError("secret value rejected, fingerprint only")
        sw=SWITCHES[organ]
        if role!="admin" and not self.switches.get(sw,False):
            self._audit("blocked",organ,actor,{"switch":sw}); raise WireError(f"switch off: {sw}")
        # admin superset same path: same handler, no backdoor branch
        result=self.handlers[organ](action,payload,actor)
        self._audit("call",organ,actor,{"action":action,"role":role})
        return result
    def health(self):
        return {"wired":sorted(self.handlers),"missing":sorted(ORGANS-set(self.handlers)),"switches":dict(self.switches),"audit_len":len(self.audit)}
    def fingerprint(self,ref): return hashlib.sha256(ref.encode()).hexdigest()[:16]
