#!/usr/bin/env python3
import copy,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_dispatch_registration_compression_precondition_2026_12_23 as m
d=m.build(); p=f=0
def ck(name,cond):
 global p,f
 if cond: p+=1
 else: f+=1; print("FAIL",name)
t=d["totals"]; sc={x["scene"]:x for x in d["scenes"]}
ck("validate",m.validate(d)==[])
ck("slips13",t["slips"]==13); ck("fields13",t["fields"]==13); ck("gates12",t["gates"]==12)
ck("payload7_record8",t["payload_fields"]==7 and t["record_fields"]==8 and d["payload_fields"]==m.PAYLOAD_FIELDS)
ck("modes_levels_peers_reasons_algorithms",t["modes"]==1 and t["levels"]==3 and t["peers"]==5 and t["reasons"]==4 and t["algorithms"]==3)
ck("view_fields",(t["view_full"],t["view_masked"],t["view_summary"])==(7,4,3))
ck("caps",(t["max_compressed"],t["max_ratio"])==(1048576,100))
ck("shrink",0<t["compressed_total"]<t["original_total"])
ck("expected3793",t["expected_receipts"]==3793)
ck("unique13",t["slip_nos_unique"]==13 and t["fingerprints_unique"]==13 and t["redaction_fingerprints_unique"]==13 and t["watermark_fingerprints_unique"]==13 and t["compression_fingerprints_unique"]==13)
ck("limits",(t["batch_max"],t["rate_max"])==(13,10))
ck("true_zero",t["true_registered"]==0 and t["true_compressed"]==0 and t["true_persisted"]==0 and t["true_dispatched"]==0 and t["closed"]==0)
a=sc["all_valid"]
ck("all_valid13",len(a["rows"])==13 and a["error_count"]==0 and a["compress_now"]==13)
ck("all_not_compressed",not a["compression_done"] and not a["compressed"] and not a["persisted"] and a["closed"]==0 and a["next_batch_unlocked"]==0)
mp=sc["masked_peer"]
ck("masked_peer13",len(mp["rows"])==13 and all(r["slip_no"].startswith("CMP-") and r["index"]==-1 for r in mp["rows"]))
ck("masked_no_original",all(r["slip_no"] not in {s["slip_no"] for s in m.slips()} for r in mp["rows"]))
ck("frontier2",len(sc["frontier2"]["rows"])==2 and sc["frontier2"]["partial_compression"])
ck("partial3",len(sc["partial3"]["rows"])==3 and sc["partial3"]["partial_compression"])
ck("james_summary_no_rows",not sc["james_summary"]["rows"] and sc["james_summary"]["error_count"]==0)
ck("row_whitelist",all(set(r)==set(m.PAYLOAD_FIELDS) for r in a["rows"]))
for k in ("commander_summary","james_summary","peer_summary","fields_subset",
          "audit_reason","storage_reason","commander_order_reason",
          "presented_fingerprints_ok","presented_error_count_ok","rate_boundary",
          "bzip2_algorithm","lzma_algorithm"):
 ck(k,sc[k]["valid"] and not sc[k]["compression_done"])
ck("dup1",sc["duplicate_idempotent"]["dup_compressions"]==1)
ck("night_queued",sc["night_queued"]["queued"] and not sc["night_queued"]["rows"])
ck("offline_queued",sc["offline_queued"]["queued"] and not sc["offline_queued"]["rows"])
ck("no_ack_compressed",all(not x["ack"] and not x["state_changed"] and not x["compression_done"] and not x["compressed"] and not x["persisted"] for x in d["scenes"]))
for k in m.ERRORED:
 ck(k,not sc[k]["valid"] and not sc[k]["rows"] and sc[k]["compress_now"]==0 and sc[k]["error_count"]>=1)
for k in m.BLOCKED:
 ck(k,bool(sc[k]["invalid"]) and not sc[k]["valid"] and not sc[k]["rows"])
allsteps=[s["step"] for s in m.slips()]
done={"registered_steps":allsteps,"completed_steps":allsteps}
spec={x["step"]:x for x in m.slips()}
ck("gate_direct_all",m.compression_gate({"compression":m._u(),**done})["matched_count"]==13)
ck("manifest_stable",m._record(spec,"dispatch")["manifest_digest"]==m._record(spec,"dispatch")["manifest_digest"])
ck("manifest_binds_audience",m._manifest(spec["dispatch"],"liudi-s1","masked","gzip-6",m.DICT_REF)[2]!=m._manifest(spec["dispatch"],"liudi-s3","masked","gzip-6",m.DICT_REF)[2])
ck("manifest_binds_level",m._manifest(spec["dispatch"],"commander","full","gzip-6",m.DICT_REF)[2]!=m._manifest(spec["dispatch"],"commander","summary","gzip-6",m.DICT_REF)[2])
ck("manifest_binds_algorithm",m._manifest(spec["dispatch"],"commander","full","gzip-6",m.DICT_REF)[2]!=m._manifest(spec["dispatch"],"commander","full","bzip2-9",m.DICT_REF)[2])
ck("manifest_binds_dict_ref",m._manifest(spec["dispatch"],"commander","full","gzip-6",m.DICT_REF)[2]!=m._manifest(spec["dispatch"],"commander","full","gzip-6","other")[2])
ck("roundtrip_sizes",all(m._manifest(spec[s],"commander","full",algo,m.DICT_REF)[1]<m._manifest(spec[s],"commander","full",algo,m.DICT_REF)[0] for s in allsteps for algo in m.ALGORITHMS))
ck("level_ok_matrix",m._level_ok("commander","full") and not m._level_ok("liudi-s1","full")
   and m._level_ok("liudi-s1","masked") and not m._level_ok("commander","masked")
   and m._level_ok("james","summary") and not m._level_ok("public","summary"))
for name,mut in [("tamper_slips",lambda x:x["totals"].update(slips=12)),
 ("tamper_payload",lambda x:x["totals"].update(payload_fields=8)),
 ("tamper_record",lambda x:x["totals"].update(record_fields=9)),
 ("tamper_expected",lambda x:x["totals"].update(expected_receipts=379)),
 ("tamper_true",lambda x:x["totals"].update(true_compressed=1)),
 ("tamper_levels",lambda x:x["totals"].update(levels=4)),
 ("tamper_view",lambda x:x["totals"].update(view_masked=7)),
 ("tamper_cap",lambda x:x["totals"].update(max_ratio=0)),
 ("tamper_price",lambda x:x.update(price=1)),
 ("tamper_exec",lambda x:x["plan"].update(executable=True)),
 ("tamper_flag",lambda x:x.update(compressed=True)),
 ("tamper_numbers",lambda x:x["true_numbers"].update(clear=1)),
 ("tamper_scene",lambda x:[s.update(rows=s["rows"][:1]) for s in x["scenes"] if s["scene"]=="all_valid"])]:
 x=copy.deepcopy(d); mut(x); ck(name,m.validate(x)!=[])
ck("digest_swap2",sc["digest_swap"]["error_count"]==2 and sc["digest_swap"]["compress_now"]==0)
ck("full_to_peer13",sc["full_to_peer"]["error_count"]==13 and not sc["full_to_peer"]["valid"])
ck("multi_error",sc["multi_error_aggregated"]["error_count"]>=3 and not sc["multi_error_aggregated"]["valid"])
ck("scenes_count",len(d["scenes"])==len(m.BLOCKED)+len(m.ERRORED)+20)
st=json.loads((HERE/"receipt-dispatch-registration-compression-precondition-status-2026-12-23.json").read_text())
ck("status_readback",st["totals"]==t and st["plan"]["fingerprint"]==d["plan"]["fingerprint"])
print(f"{p} pass / {f} fail")
sys.exit(1 if f else 0)
