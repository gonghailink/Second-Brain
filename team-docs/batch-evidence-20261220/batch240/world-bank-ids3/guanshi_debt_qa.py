"""观势债务问答面样机: 国家债务一问一答.
三套口径分段呈现、分源标注、禁混算(不相加不平均不成一个数).
IDS货架=batch239 shelf; IMF/BIS货架=本目录 shelf. 未部署, 观势真接线另派.
用法: python3 guanshi_debt_qa.py PAK | USA | JPN | CHN
"""
import glob, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "batch239", "world-bank-ids2"))
from debt_collectors import CALIBRES, ISO3_TO_CN, read_shelf, assert_same_calibre
from ids2_collector import query_shelf

HERE = os.path.dirname(os.path.abspath(__file__))
IDS_SHELF = sorted(glob.glob(os.path.join(HERE, "..", "..", "batch239",
                                          "world-bank-ids2", "shelf", "*.jsonl.gz")))

def _bn(v):
    return f"{v/1e8:,.1f}亿美元"

def answer(iso3, year=2024):
    cn = ISO3_TO_CN.get(iso3, iso3)
    lines = [f"问:{cn}({iso3})债务情况如何?",
             f"答(分口径,禁混算):"]
    # 1 IDS 外债
    total = query_shelf(IDS_SHELF, debtor=iso3, creditor="WLD", year=year,
                        series="DT.DOD.DECT.CD")
    if total:
        top = [r for r in query_shelf(IDS_SHELF, debtor=iso3, year=year,
                                      series="DT.DOD.DECT.CD", top=8)
               if r["creditor_code"] != "WLD"][:4]
        gni = query_shelf(IDS_SHELF, debtor=iso3, creditor="WLD", year=year,
                          series="DT.DOD.DECT.GN.ZS")
        china = query_shelf(IDS_SHELF, debtor=iso3, creditor="China", year=year,
                            series="DT.DOD.DECT.CD")
        lines.append(f"【{CALIBRES['WB_IDS']}】{year}年外债存量总计{_bn(total[0]['value'])}"
                     + (f",占GNI {gni[0]['value']:.1f}%" if gni else "")
                     + ";主要债权人:" + "、".join(
                         f"{r['creditor']} {_bn(r['value'])}" for r in top)
                     + (f";其中欠中国{_bn(china[0]['value'])}" if china else ""))
    else:
        lines.append(f"【{CALIBRES['WB_IDS']}】无数据——IDS只覆盖中低收入债务国,"
                     f"{cn}不在内(缺失不填零,发达口由下两源补)")
    # 2 IMF WEO 政府债务/GDP (2024实际年 + 最新预测年分开标)
    imf = [r for r in read_shelf(os.path.join(HERE, "shelf", "imf-weo-govdebt.jsonl.gz"))
           if r["country"] == iso3]
    if imf:
        assert_same_calibre(imf)
        cur = [r for r in imf if r["year"] == year]
        fc = [r for r in imf if r["year"] > year]
        seg = f"【{CALIBRES['IMF_WEO']}】"
        if cur:
            seg += f"{year}年一般政府总债务占GDP {cur[0]['value_pct_gdp']:.1f}%"
        if fc:
            last = max(fc, key=lambda r: r["year"])
            seg += f";WEO预测{last['year']}年{last['value_pct_gdp']:.1f}%(预测非实绩)"
        lines.append(seg)
    # 3 BIS 总信贷/GDP 最新季
    bis = [r for r in read_shelf(os.path.join(HERE, "shelf", "bis-tc-credit.jsonl.gz"))
           if r["country"] == iso3]
    if bis:
        assert_same_calibre(bis)
        latest = max(r["period"] for r in bis)
        seg = f"【{CALIBRES['BIS_TC']}】{latest}:"
        for code in ("C", "G", "P"):
            hit = [r for r in bis if r["period"] == latest and r["borrower"] == code]
            if hit:
                seg += f"{hit[0]['borrower_label']}占GDP {hit[0]['value_pct_gdp']:.1f}%;"
        lines.append(seg.rstrip(";"))
    else:
        lines.append(f"【{CALIBRES['BIS_TC']}】无数据——BIS总信贷只覆盖主要经济体,{cn}不在内")
    lines.append("注:以上三数口径不同(外债存量/政府债务/部门信贷),不可相加或平均;双路对照判定走八维。")
    return "\n".join(lines)

if __name__ == "__main__":
    for iso in (sys.argv[1:] or ["PAK"]):
        print(answer(iso.upper()))
        print()
