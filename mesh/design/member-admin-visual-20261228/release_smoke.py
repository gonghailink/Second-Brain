"""部署冒烟演练（生产闸准备，本地样本，未部署）。

判定：正式鉴权/预检/备份/发布包已在，但放行前无一处把服务真起
来实测健康、鉴权闸、安全头与收费关死，部署后才发现起不来或闸
漏开就晚了。冒烟只在本机回环临时端口起服务逐项实测，结果只记
检查名与状态码，不记响应体、账号、密码或会话。冒烟全过不等于
已部署/上线，生产六闸恒 0/6、deploy_allowed 恒 False，
sellable=0、charging=false、真数 0/118 未翻。
"""
import http.client
import json
import sys
import threading
import urllib.parse

CHECKS = [
    "health_gates_closed",
    "security_headers_present",
    "unauth_users_redirect_login",
    "unauth_api_401",
    "login_page_local_sample",
    "wrong_password_401",
    "unknown_route_404",
    "method_not_allowed_405",
    "checkout_unauth_401",
    "release_api_unauth_401",
]


def status():
    return {
        "checks": list(CHECKS),
        "checks_total": len(CHECKS),
        "last_run": None,
        "run_required_before_release": True,
        "smoke_is_deployment": False,
        "deployed": False,
        "online": False,
        "gates_passed": 0,
        "gates_total": 6,
        "deploy_allowed": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "true_numbers": "0/118",
    }


def _req(port, method, path, body=None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    headers = {"Content-Type": "application/x-www-form-urlencoded"}
    if method == "POST":
        headers["Origin"] = f"http://127.0.0.1:{port}"
    conn.request(method, path, body=body, headers=headers)
    resp = conn.getresponse()
    data = resp.read().decode("utf-8", "replace")
    result = (resp.status, dict(resp.getheaders()), data)
    conn.close()
    return result


def run_smoke():
    import app  # 延迟导入，避免与 app.py 循环导入

    srv = app.make_server(0)
    port = srv.server_address[1]
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    results = []

    def record(name, ok, code):
        results.append({"name": name, "ok": bool(ok), "status": code})

    try:
        code, headers, body = _req(port, "GET", "/health")
        try:
            health = json.loads(body)
        except ValueError:
            health = {}
        record("health_gates_closed",
               code == 200 and health.get("ok") is True
               and health.get("deployed") is False
               and health.get("sellable") == 0
               and health.get("charging") is False, code)
        record("security_headers_present",
               headers.get("Cache-Control") == "no-store"
               and "frame-ancestors 'none'" in
               headers.get("Content-Security-Policy", "")
               and headers.get("X-Content-Type-Options") == "nosniff"
               and headers.get("X-Frame-Options") == "DENY"
               and "camera=()" in headers.get("Permissions-Policy", ""),
               code)
        code, headers, _ = _req(port, "GET", "/users")
        record("unauth_users_redirect_login",
               code == 302 and headers.get("Location") == "/login", code)
        code, _, _ = _req(port, "GET", "/api/users")
        record("unauth_api_401", code == 401, code)
        code, _, body = _req(port, "GET", "/login")
        record("login_page_local_sample",
               code == 200 and "未部署" in body, code)
        bad = urllib.parse.urlencode(
            {"email": "smoke-drill@example.com", "password": "wrong"})
        code, _, _ = _req(port, "POST", "/login", bad)
        record("wrong_password_401", code == 401, code)
        code, _, _ = _req(port, "GET", "/no-such-route-smoke")
        record("unknown_route_404", code == 404, code)
        code, _, _ = _req(port, "PUT", "/users")
        record("method_not_allowed_405", code == 405, code)
        code, _, _ = _req(port, "POST", "/cockpit/membership/checkout", "")
        record("checkout_unauth_401", code == 401, code)
        code, _, _ = _req(port, "GET", "/api/cockpit/release")
        record("release_api_unauth_401", code == 401, code)
    finally:
        srv.shutdown()
        srv.server_close()
    passed = sum(1 for r in results if r["ok"])
    return {
        "ok": passed == len(CHECKS) and len(results) == len(CHECKS),
        "checks": results,
        "checks_passed": passed,
        "checks_total": len(CHECKS),
        "failed": [r["name"] for r in results if not r["ok"]],
        "loopback_only": True,
        "smoke_is_deployment": False,
        "deployed": False,
        "online": False,
        "gates_passed": 0,
        "gates_total": 6,
        "deploy_allowed": False,
        "sellable": 0,
        "charging": False,
        "purchasable": False,
        "price": None,
        "true_numbers": "0/118",
    }


def main(argv):
    result = run_smoke()
    if "--json" in argv:
        print(json.dumps(result, ensure_ascii=False))
    else:
        for row in result["checks"]:
            print(("PASS " if row["ok"] else "FAIL ")
                  + row["name"] + " " + str(row["status"]))
        print(f"{result['checks_passed']}/{result['checks_total']} "
              "smoke local-sample deployed=False sellable=0 "
              "charging=False gates=0/6 true=0/118")
    return 0 if result["ok"] else 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
