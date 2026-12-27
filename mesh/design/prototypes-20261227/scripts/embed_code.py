#!/usr/bin/env python3
"""嵌入探活判定: 图纸行语义嵌入。恢复判据 recall exit0+语义命中>0;
HTTP400/timeout=DEGRADED; list_recent对照区分大脑活/嵌入坏。不换模型不冒充。"""
import json, sys

def judge(recall_exit, hits, charged=0, error="", control_exit=None):
    if recall_exit == 0 and hits > 0:
        return {"state": "RECOVERED", "degraded": False, "hits": hits, "charged": charged}
    kind = "http400" if "400" in error else "timeout" if "timeout" in error.lower() else "other"
    brain_alive = (control_exit == 0) if control_exit is not None else None
    return {"state": "DEGRADED", "degraded": True, "kind": kind, "hits": hits,
            "charged": charged, "brain_alive": brain_alive,
            "switch_model": False, "claim_recovered": False}

def selftest():
    c = []
    c.append(judge(0, 3)["state"] == "RECOVERED")
    c.append(judge(1, 0, 0, "embedMany HTTP 400", 0)["kind"] == "http400")
    c.append(judge(1, 0, 0, "timeout", 0)["brain_alive"] is True)
    c.append(judge(0, 0)["degraded"] is True)  # exit0无命中不算恢复
    c.append(judge(1, 0)["switch_model"] is False)
    c.append(judge(1, 0, 0, "HTTP 400", 1)["brain_alive"] is False)
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1

if __name__ == "__main__":
    if "--selftest" in sys.argv: sys.exit(selftest())
    print(json.dumps(judge(1, 0, 0, "HTTP 400", 0), ensure_ascii=False))
