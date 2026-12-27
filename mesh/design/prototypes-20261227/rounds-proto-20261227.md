# 采集四轮样机（2026-12-27，S6 liudi-rounds-proto-s6-1227）

判定：本地纯计算样机建成并亲跑自测 19/19 过；四轮为提案未施工、未点火、未改 workflow，
三锁仍 0/17，首装首抓须掌舵人放行，sellable=0。

## 实物
- 脚本 `wiki/scripts/rounds_proto.py` 7,165B，sha256 `68f2cec8…e7b6`
- 亲跑：`python3 scripts/rounds_proto.py --selftest` exit 0
  `selftest ok pass=19 fail=0 rounds=4 current=2 constructed=false ignition=false locks=0/17`
- 旁证：triad all PASS；仓头亲核 HEAD=origin/main=`914ffaf2` 脏 0；
  REFERENCE 24,699B 子弹头 grep 1（canonical 已推 f542821，09:00 窗验根治）。

## 四轮（北京时间锚点，zoneinfo 换算，DST 自动不手写偏移）
| 轮 | 北京 | 区 | 2026-12-27 本地 | 夏令时例 2026-07-01 |
|---|---|---|---|---|
| 亚太 apac | 10:00 | Asia/Tokyo | 11:00 +09 | 同 |
| 欧洲 europe | 17:30 | Europe/London | 09:30 +00 | 10:30 +01 (BST) |
| 美东 us_east | 22:00 | America/New_York | 09:00 -05 (EST) | 10:00 -04 (EDT) |
| 美西+补漏 us_west | 02:00 | America/Los_Angeles | 前日 10:00 -08 (PST) | 前日 11:00 -07 (PDT) |

各轮卡各洲官方早上发布后；下一轮计算亲测（08:30→亚太 10:00 等 90 分钟；
23:00→美西 02:00）。

## 闸
- 慢数据官方日历闸：不在官方发布日 `skip:not_official_day`，不空抓；官方日才跑。
- 预算闸 80/90/95：>=80 预警降频（只跑头部源）、>=90 只跑硬节点轮、
  >=95 停非必要（硬节点除外）；用量未知 fail-closed 拒扩轮，不沿用旧数。
- GitHub Actions 免费额度与 CI 共预算：四轮施工前须单轮时长压住 + 预算对账，
  本样机不触发任何运行。

## 与现役对照
- 现役：aladdin-daily 北京 08:00/20:00 两轮（UTC cron `0 0,12 * * *`，仓内亲核），
  aladdin-weekly 周一北京 08:00，adsb 每小时。
- 提案四轮 10:00/17:30/22:00/02:00 未施工；两轮不漏但部分迟半天，
  四轮覆盖各洲发布窗。定版/施工序待指挥官落字，点火首抓等掌舵人放行。

## 边界
只做本地时刻/闸计算，未点火、未首抓、未注册、未改 workflow、未推仓、未发信、
未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。
不自销账，待指挥官验收。
