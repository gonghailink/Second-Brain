"""就绪探针闸（生产闸准备，本地推进，未部署）。

/health 只证明进程活着；/readyz 证明可接生产流量。两者分开，
防负载均衡把流量打给未过闸的样本：
- 六闸未全过、配置有卡点、清单不全、未部署，任一成立即 503
  具名卡点，ready_for_traffic=False，fail-closed；
- 只报卡点名（环境变量名级），永不回显任何值/路径/秘密；
- 本地样本恒 not_ready，sellable=0、charging=False、真数0/118，
  探针齐不等于已部署，部署等掌舵人放行+亲看+法律复核。
"""
import json
import re
import sys

_SAFE = re.compile(r"^[A-Za-z0-9_:.\-/]+$")


def _safe_name(raw):
    name = str(raw)
    return name if _SAFE.match(name) else "unnamed_blocker"


def evaluate(manifest_complete, gates_passed, gates_total,
             config_blockers, deployed):
    blockers = []
    if not manifest_complete:
        blockers.append("manifest_incomplete")
    if gates_passed < gates_total:
        blockers.append(
            "release_gates_not_passed:%d/%d" % (gates_passed, gates_total))
    for raw in config_blockers or []:
        blockers.append("config:" + _safe_name(raw))
    if not deployed:
        blockers.append("not_deployed")
    ready = not blockers
    return {
        "ok": ready,
        "ready_for_traffic": ready,
        "liveness_probe": "/health",
        "readiness_probe": "/readyz",
        "health_200_means_alive_only": True,
        "blockers": blockers,
        "gates_passed": gates_passed, "gates_total": gates_total,
        "deploy_allowed": False, "deployed": bool(deployed),
        "online": False, "sellable": 0, "charging": False,
        "purchasable": False, "price": None, "true_numbers": "0/118",
        "verdict": "过" if ready else "待补",
        "note": "就绪探针齐不等于已部署，部署等掌舵人放行",
    }


def status():
    return {
        "liveness_probe": "/health", "readiness_probe": "/readyz",
        "health_200_means_alive_only": True,
        "ready_for_traffic": False, "deploy_allowed": False,
        "deployed": False, "online": False, "sellable": 0,
        "charging": False, "purchasable": False, "price": None,
        "true_numbers": "0/118",
        "note": "本地样本恒503具名卡点，六闸全过+部署后才可接流量",
    }


def main(argv=None):
    print(json.dumps(status(), ensure_ascii=False, indent=2))
    return 2


if __name__ == "__main__":
    sys.exit(main())
