"""Do-Not-Call guard organ (F-20261210-040, switch/human-gate).
Only the do-not-call list organ is absorbed; auto-approve purchase is NOT."""
import re
def normalize(target):
    t=str(target).strip().lower()
    digits=re.sub(r"\D","",t)
    if len(digits)>=7 and re.fullmatch(r"[+0-9 ()\-]+",t):
        if len(digits)==13 and digits.startswith("86"): digits=digits[2:]
        if len(digits)==11 and digits.startswith("1"): digits=digits[1:]
        return digits
    return t
def check_call(target, do_not_call, *, override=False):
    norm=normalize(target)
    listed={normalize(x) for x in do_not_call}
    if norm in listed and not override:
        return {"allowed":False,"reason":"do_not_call","notice":"对方已要求勿扰，拒拨","target":norm}
    if norm in listed and override:
        return {"allowed":False,"reason":"do_not_call_override_denied","notice":"勿扰名单不可单方覆盖","target":norm}
    if not norm:
        return {"allowed":False,"reason":"empty_target","notice":"目标为空","target":norm}
    return {"allowed":True,"reason":"not_listed","notice":"","target":norm}
