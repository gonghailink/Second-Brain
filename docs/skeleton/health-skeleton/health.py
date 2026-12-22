class Health:
 def __init__(self): self.audit=[]
 def check(self,actor,metrics):
  if actor not in ("team","admin"): raise PermissionError("health internal")
  alarms=[]
  for k,v in metrics.items():
   if k=="d1_write_pct" and v>=90: alarms.append("d1_write_circuit")
   elif k=="d1_write_pct" and v>=70: alarms.append("d1_write_warn")
   if k=="d1_read_pct" and v>=90: alarms.append("d1_read_circuit")
   elif k=="d1_read_pct" and v>=70: alarms.append("d1_read_warn")
   if k=="embedding" and v!="ok": alarms.append("embedding_degraded")
  self.audit.append((actor,tuple(alarms)))
  return {"alarms":alarms,"ok":not alarms}
 def audit_log(self): return list(self.audit)
