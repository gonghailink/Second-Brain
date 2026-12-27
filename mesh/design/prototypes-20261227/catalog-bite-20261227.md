# 目录咬合补正 · Companies House 一案两口径（2026-12-27，S6）

判定：两案判定脚本建成并亲跑过，214 卡现状复算与登记对版（bite_ok 162 / mismatch 1 不变）；不改真卡、不自裁，裁哪案待指挥官落字。sellable=0、charging=false。

## 现状亲核（仓头 914ffaf2 = origin/main，工作树干净）

- `catalog_adapter.run(sb434)` 复算：files 214、total 214、adapted_valid_bite_ok 1、**bite_ok 162、bite_mismatch 1**、duplicate_source_ids 49；licence conditional198/cc-by2/share_alike3/public_domain7/us_gov4。与夜核登记逐数对版，无漂移。
- 唯一 mismatch 卡：`companieshouse-catalogue-card.json`，source_id `companies-house-bulk`。
  - official `http://download.companieshouse.gov.uk/BasicCompanyData-2026-12-24-part1_7.zip` → registrable `companieshouse.gov.uk`
  - api `https://api.company-information.service.gov.uk/search/companies?...` → registrable `service.gov.uk`
  - pending 含 `official_bite:domain_mismatch_public_suffix`，另有 `auth_key_reserved_unresolved`（API 钥保留未办）、lang/method 缺口——即使咬合放行，本卡 adapted_valid 仍不过。

## 两案口径（脚本 `scripts/catalog_bite_check.py`）

- **A案 维持 mismatch（现行）**：official 与 api 的 registrable 域严格相等才 bite。214 卡：bite_ok 162 / mismatch 1。
- **B案 放宽同主体域**：跨域须同主体证据表逐对登记（主体名+两域+证据出处三件齐）才 bite；仅同公共后缀（gov.uk）不算同主体，无登记/缺证据 fail-closed 仍 mismatch。214 卡模拟：bite_ok 163 / mismatch 0，翻转仅 `companies-house-bulk` 一卡；adapted_valid_bite_ok 仍 1（该卡 auth/lang/method 缺口未清，咬合放行不等于可售，商用双过仍 0）。
- 防误放自测：www.gov.uk 对 service.gov.uk 非同主体不放行；companieshouse 对异主体域不放行；空表/缺证据登记不生效。

## 亲跑真数

- `python3 scripts/catalog_bite_check.py --selftest` exit 0：`selftest ok pass=11 fail=0 cases=2 sellable=0`
- `python3 scripts/catalog_bite_check.py /home/hatch/workspace/sb434`：`{"total": 214, "adapted_valid_bite_ok": 1, "A": {"bite_ok": 162, "bite_mismatch": 1}, "B": {"bite_ok": 163, "bite_mismatch": 0, "flipped": ["companies-house-bulk"]}, "duplicate_source_ids": 49}`
- `catalog_adapter.py --selftest` 过（原咬合断言 b15 is False 未动）。
- 旁证：REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 整点镜像验根治）。

## 裁定点（指挥官落字，不自裁）

1. 裁 A：维持严格同域，CH 卡 bite mismatch 常驻 pending，直到卡面 official 改指 service.gov.uk 面或拆卡（bulk 卡与 API 卡分开）；脚本 B 面作废。
2. 裁 B：同主体证据表入正式口径，逐对登记+证据出处为硬门，后续跨域卡一律照此登记才放行；须同步 semantic_catalog 骨架咬合判定与 catalog_adapter pending 标注，单提交+214 卡复算回读。
3. 两案都不改 sellable：三锁 0/17、商用双过 0、首装首抓等掌舵人放行不变。

边界：只做判定脚本+复算，未改真卡、未改 catalog_adapter 本体、未推仓、未发信、未部署、未收费、未碰 D1、未删件；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。不自销账，待指挥官裁口径+验收。
