import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from health_production_adapter import parse_d1_output

sample = "D1 UTC日 2026-12-22: OK 写总量 4,723/100,000（预警 70,000 熔断 90,000） 读总量 701,448/5,000,000（预警 4,000,000） | second-brain-db 写99 读530,661"
assert parse_d1_output(sample) == (4723, 701448)
try:
    parse_d1_output("garbage")
    assert False
except ValueError:
    pass
print("2/2")
