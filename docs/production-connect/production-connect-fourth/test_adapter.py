import data_sale_production_adapter as a
r=a.run()
assert r["items"]==17 and r["catalogue_items"]==17
assert r["files_checked"]==17 and r["bytes_ok"]==17 and r["sha256_ok"]==17
assert r["missing"]==[] and r["mismatch"]==[]
assert r["total_bytes_declared"]==r["total_bytes_items_sum"]==6435138
assert r["total_rows_declared"]==r["total_rows_items_sum"]==313792
assert r["sellable"]==0 and "NOT_UPLOADED" in r["sellable_gate"]["blocked"] and "PRICING_NULL" in r["sellable_gate"]["blocked"]
print("PASS 6/6")
