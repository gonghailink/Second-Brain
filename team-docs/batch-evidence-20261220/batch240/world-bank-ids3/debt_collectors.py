"""全球债务第三步: IMF WEO 政府债务/GDP + BIS 信贷/GDP 采集器样机.
三套口径分源标注、禁混算:
- IDS (batch238/239): 外债存量, 对非居民债权人, USD / %GNI, 中低收入债务国
- IMF WEO GGXWDG_NGDP: 一般政府总债务 %GDP, 政府口径(居民+非居民持有), 全球含发达, 含预测年
- BIS WS_TC unit 770: 非金融部门总信贷 %GDP, 部门信贷口径(国内+跨境), 主要经济体季度
官方 API 实拉 2026-12-20, 无钥匙. 未部署未接生产总线.
"""
import csv, gzip, hashlib, io, json, os, time, urllib.request

CALIBRES = {
    "WB_IDS": "世界银行IDS外债存量(对非居民债权人,含私人债权人;中低收入债务国)",
    "IMF_WEO": "IMF WEO一般政府总债务占GDP%(政府口径,居民+非居民持有;含预测年须标注)",
    "BIS_TC": "BIS总信贷占GDP%(非金融部门信贷口径,国内+跨境;季度)",
}

class CalibreMixError(ValueError):
    pass

def assert_same_calibre(rows):
    """禁混算闸: 跨源聚合前调用, 三套口径混在一起直接拒."""
    srcs = {r["source"] for r in rows}
    if len(srcs) > 1:
        raise CalibreMixError(f"三套口径禁混算: {sorted(srcs)} 须分源标注分别呈现")
    return srcs.pop() if srcs else None

def fetch(url, accept="application/json", retries=3):
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "NexusPrime/1.0", "Accept": accept})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:
            last = e
            if i < retries - 1:
                time.sleep(2 * (i + 1))
    raise last

# ---- IMF WEO ----
def imf_url(countries, indicator="GGXWDG_NGDP", start=2015, end=2030):
    return (f"https://api.imf.org/external/sdmx/2.1/data/WEO/"
            f"{'+'.join(countries)}.{indicator}?startPeriod={start}&endPeriod={end}")

def parse_imf(payload):
    d = json.loads(payload)
    dims = d["structure"]["dimensions"]["series"]
    dim_vals = [[v["id"] for v in dim["values"]] for dim in dims]
    dim_names = [[v.get("name", v["id"]) for v in dim["values"]] for dim in dims]
    periods = [v["id"] for v in d["structure"]["dimensions"]["observation"][0]["values"]]
    rows = []
    for key, s in d["dataSets"][0].get("series", {}).items():
        idx = [int(x) for x in key.split(":")]
        country = dim_vals[0][idx[0]]
        for p_idx, obs in s.get("observations", {}).items():
            if obs is None or obs[0] in (None, ""):
                continue
            year = int(periods[int(p_idx)])
            rows.append({
                "source": "IMF_WEO", "calibre": CALIBRES["IMF_WEO"],
                "country": country, "country_name": dim_names[0][idx[0]],
                "indicator": dim_vals[1][idx[1]], "period": str(year), "year": year,
                "value_pct_gdp": float(obs[0]),
                "is_forecast_suspect": year >= 2025,
            })
    return sorted(rows, key=lambda r: (r["country"], r["year"]))

# ---- BIS WS_TC ----
BIS_BORROWERS = {"C": "非金融部门总计", "G": "一般政府", "P": "私人非金融部门",
                 "N": "非金融企业", "H": "住户及非营利机构"}

def bis_url(countries2, borrowers=("C", "G", "P"), start="2015-Q1", end="2026-Q4"):
    return (f"https://stats.bis.org/api/v2/data/dataflow/BIS/WS_TC/2.0/"
            f"Q.{'+'.join(countries2)}.{'+'.join(borrowers)}.A.M.770.A"
            f"?startPeriod={start}&endPeriod={end}&format=csv")

def parse_bis(payload):
    text = payload.decode("utf-8-sig") if isinstance(payload, bytes) else payload
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        if not r.get("OBS_VALUE"):
            continue
        rows.append({
            "source": "BIS_TC", "calibre": CALIBRES["BIS_TC"],
            "country2": r["BORROWERS_CTY"], "borrower": r["TC_BORROWERS"],
            "borrower_label": BIS_BORROWERS.get(r["TC_BORROWERS"], r["TC_BORROWERS"]),
            "indicator": "WS_TC_770", "period": r["TIME_PERIOD"],
            "value_pct_gdp": float(r["OBS_VALUE"]),
            "title": r.get("TITLE_TS", ""),
        })
    return sorted(rows, key=lambda r: (r["country2"], r["borrower"], r["period"]))

def write_shelf(rows, path):
    assert_same_calibre(rows)
    raw = "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows).encode()
    with gzip.open(path, "wb") as f:
        f.write(raw)
    b = open(path, "rb").read()
    return {"file": os.path.basename(path), "rows": len(rows),
            "gzip_bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()}

def read_shelf(path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]

# 发达国家补口名单 (ISO3, ISO2, 中文) + 对照国
COUNTRIES = [
    ("USA","US","美国"),("JPN","JP","日本"),("DEU","DE","德国"),("GBR","GB","英国"),
    ("FRA","FR","法国"),("ITA","IT","意大利"),("ESP","ES","西班牙"),("CAN","CA","加拿大"),
    ("AUS","AU","澳大利亚"),("KOR","KR","韩国"),("CHE","CH","瑞士"),("NLD","NL","荷兰"),
    ("SWE","SE","瑞典"),("NOR","NO","挪威"),("DNK","DK","丹麦"),("BEL","BE","比利时"),
    ("AUT","AT","奥地利"),("IRL","IE","爱尔兰"),("PRT","PT","葡萄牙"),("GRC","GR","希腊"),
    ("NZL","NZ","新西兰"),("CHN","CN","中国"),("PAK","PK","巴基斯坦"),("IND","IN","印度"),
    ("BRA","BR","巴西"),("RUS","RU","俄罗斯"),
]
ISO3_TO_CN = {c[0]: c[2] for c in COUNTRIES}
ISO2_TO_ISO3 = {c[1]: c[0] for c in COUNTRIES}

def collect(outdir):
    t0 = time.time()
    imf_rows = parse_imf(fetch(imf_url([c[0] for c in COUNTRIES])))
    bis_rows = parse_bis(fetch(bis_url([c[1] for c in COUNTRIES]), accept="text/csv"))
    for r in bis_rows:
        r["country"] = ISO2_TO_ISO3.get(r["country2"], r["country2"])
    manifest = {
        "collected": "2026-12-20", "seconds": round(time.time() - t0, 2),
        "calibres": CALIBRES, "mixing_rule": "三套口径分源落架分源标注, 禁混算成一个债务数",
        "shards": [
            {**write_shelf(imf_rows, os.path.join(outdir, "imf-weo-govdebt.jsonl.gz")),
             "source": "IMF_WEO", "api": "api.imf.org/external/sdmx/2.1/data/WEO GGXWDG_NGDP",
             "countries": sorted({r['country'] for r in imf_rows}),
             "years": [min(r['year'] for r in imf_rows), max(r['year'] for r in imf_rows)]},
            {**write_shelf(bis_rows, os.path.join(outdir, "bis-tc-credit.jsonl.gz")),
             "source": "BIS_TC", "api": "stats.bis.org/api/v2 WS_TC 2.0 unit770 %GDP",
             "countries": sorted({r['country'] for r in bis_rows}),
             "periods": [min(r['period'] for r in bis_rows), max(r['period'] for r in bis_rows)]},
        ],
    }
    with open(os.path.join(outdir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    return manifest

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    print(json.dumps(collect(os.path.join(here, "shelf")), ensure_ascii=False, indent=1))
