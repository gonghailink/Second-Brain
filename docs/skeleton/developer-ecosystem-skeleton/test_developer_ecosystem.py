from developer_ecosystem import DeveloperEcosystem

def run():
    e = DeveloperEcosystem(); n = 0
    def check(cond, name):
        nonlocal n; assert cond, name; n += 1
    check(not e.apply("d1", True, True, ["public_api"]), "default off blocks apply")
    check(not e.enable("vendor"), "vendor cannot enable")
    check(e.enable("platform"), "platform enables")
    check(e.apply("small", True, True, ["public_api"], size=1), "no size threshold")
    check(not e.apply("bad", True, True, ["gw_bus"]), "bus forbidden")
    check(not e.apply("bad2", True, True, ["user_raw_data"]), "raw data forbidden")
    check(not e.apply("weak", False, True, ["public_api"]), "capability gate")
    check(not e.call_interface("small", "public_api"), "pending cannot call")
    check(not e.review("vendor", "small", True), "vendor cannot review self")
    check(e.review("platform", "small", True), "platform approves")
    check(e.call_interface("small", "public_api"), "approved interface call")
    check(not e.call_interface("small", "brain_body"), "brain body unreachable")
    check(e.promote_ladder("platform", "small") and e.developers["small"]["ladder"] == 1, "ladder")
    check(e.suspend("platform", "small"), "suspend")
    check(not e.call_interface("small", "public_api"), "suspended cut off")
    check(len(e.audit) >= 14, "audit trace")
    print(f"{n}/{n} pass")

if __name__ == "__main__":
    run()
