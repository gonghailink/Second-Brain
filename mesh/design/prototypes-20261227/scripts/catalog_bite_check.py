#!/usr/bin/env python3
"""目录咬合一案判定: Companies House 跨 registrable 域 mismatch 两案口径.
A案(现行): official 与 api 的 registrable 域严格相等才 bite.
B案(放宽同主体域): 跨域时须同主体证据表逐对登记(主体名+两域+证据出处),
  登记齐才 bite; 仅同公共后缀(gov.uk)不算同主体, 无登记 fail-closed 仍 mismatch.
只判定不改真卡、不自裁; 裁哪案指挥官落字.
"""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_adapter import adapt, registrable, run

# B案同主体证据表: 逐对登记, 每对须主体名/两域/证据三件齐, 缺一不生效.
# 本表仅为判定演示登记(证据取自卡面自述), 是否采 B 案待指挥官裁.
SAME_SUBJECT = [
    {"subject": "Companies House",
     "domains": ["companieshouse.gov.uk", "service.gov.uk"],
     "evidence": "卡面 name 明写 Companies House 官方 bulk + official API "
                 "api.company-information.service.gov.uk; 两面同属英国政府 "
                 "Companies House 服务(卡 companieshouse-catalogue-card.json)"},
]

def bite_a(official, api):
    if not official or not api:
        return None
    return registrable(official) == registrable(api)

def bite_b(official, api, table=SAME_SUBJECT):
    a = bite_a(official, api)
    if a is not False:
        return a
    pair = {registrable(official), registrable(api)}
    for e in table:
        if not (e.get("subject") and e.get("evidence")):
            continue  # 证据不齐登记不生效
        if set(e.get("domains") or []) == pair:
            return True
    return False

def recount(root):
    """214 卡两案复算: A 用现行 run(); B 逐卡重判 bite, 其余 pending 不动."""
    base = run(root)
    files = sorted(glob.glob(os.path.join(root, "executor/semantic/*catalogue-card*.json")))
    cards = []
    for f in files:
        d = json.load(open(f))
        cards.extend(d.get("cards") or [d])
    b_ok = b_no = 0; flipped = []
    for c in cards:
        card, pend, bite = adapt(c)
        bb = bite_b(card["official_url"], card["api_endpoint"])
        if bb is True: b_ok += 1
        elif bb is False: b_no += 1
        if bite is False and bb is True:
            flipped.append(c.get("source_id"))
    return {"total": base["total"], "adapted_valid_bite_ok": base["adapted_valid_bite_ok"],
            "A": {"bite_ok": base["bite_ok"], "bite_mismatch": base["bite_mismatch"]},
            "B": {"bite_ok": b_ok, "bite_mismatch": b_no, "flipped": flipped},
            "duplicate_source_ids": base["duplicate_source_ids"]}

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        ch_off = "http://download.companieshouse.gov.uk/X.zip"
        ch_api = "https://api.company-information.service.gov.uk/search/companies"
        n = 0
        def ck(cond):
            global n; assert cond; n += 1
        ck(bite_a(ch_off, ch_api) is False)                    # A案 CH mismatch
        ck(bite_b(ch_off, ch_api) is True)                     # B案登记齐放行
        ck(bite_b(ch_off, ch_api, table=[]) is False)          # 无登记 fail-closed
        ck(bite_b(ch_off, ch_api, table=[{"subject": "X", "domains":
            ["companieshouse.gov.uk", "service.gov.uk"]}]) is False)  # 缺证据不生效
        # 仅同 gov.uk 公共后缀、非同主体: B案不放行(防整后缀误放)
        ck(bite_b("https://www.gov.uk/x", "https://api.company-information.service.gov.uk/y") is False)
        ck(bite_b("https://download.companieshouse.gov.uk/x",
                  "https://evil.example.com/y") is False)      # 异主体域不放行
        ck(bite_a("https://api.worldbank.org/v2", "https://data.worldbank.org/x") is True)
        ck(bite_b("https://api.worldbank.org/v2", "https://data.worldbank.org/x") is True)
        ck(bite_a(None, ch_api) is None and bite_b(None, ch_api) is None)
        ck(registrable(ch_off) == "companieshouse.gov.uk")
        ck(registrable(ch_api) == "service.gov.uk")
        print(f"selftest ok pass={n} fail=0 cases=2 sellable=0")
    else:
        root = sys.argv[1] if len(sys.argv) > 1 else "/home/hatch/workspace/sb434"
        print(json.dumps(recount(root), ensure_ascii=False))
