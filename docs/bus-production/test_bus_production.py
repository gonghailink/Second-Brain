import importlib.util, pathlib
p = pathlib.Path(__file__).resolve().parent / "bus_production.py"
spec = importlib.util.spec_from_file_location("bus_production", p)
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
pb = m.ProductionBus()
admin = {"id": "chair", "role": "admin"}
public = {"id": "p1", "role": "public"}
checks = []
def ck(name, cond):
    checks.append((name, bool(cond)))
ck("registered_20", len(pb.registry) == 20)
ck("admin_status_20", all(pb.call(admin, c, "production_status")["ok"] for c in pb.columns()))
ck("admin_evidence_20", all(pb.call(admin, c, "production_evidence")["ok"] for c in pb.columns()))
ck("user_routes_9", len(pb.list_production_routes({"role": "user"})) == 9)
ck("public_routes_3", len(pb.list_production_routes(public)) == 3)
ck("public_health_denied", not pb.call(public, "health", "production_status")["ok"])
ck("public_data_sale_ok", pb.call(public, "data-sale", "production_status")["ok"])
ck("unknown_denied", not pb.call({"role": "root"}, "health", "production_status")["ok"])
ck("no_actor_denied", not pb.call(None, "health", "production_status")["ok"])
ck("dangerous_denied", not pb.call(admin, "health", "deploy")["ok"])
ck("bad_envelope_denied", not pb.dispatch({})["ok"])
ck("audit_verify", pb.verify_audit())
r = m.live_run()
ck("gw_not_wired", r["gw_transport_code"] == "gw_not_wired")
ck("gw_0_20_honest", r["production_gw"] == "0/20" and r["deployed"] == 0)
failed = [n for n, ok in checks if not ok]
print(f"{len(checks)-len(failed)}/{len(checks)} PASS" + (f" FAILED={failed}" if failed else ""))
raise SystemExit(1 if failed else 0)
