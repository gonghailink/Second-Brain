# 图纸旋转回填实测 · 2026-12-27

判定：口头定版「中心大脑是旋转的」已回填图纸正本两处，代码断言复跑过；未部署、真数未翻，sellable=0。

## 开关账
- begin ack 2026-12-27 13:41:16 北京时间、taken 13:41:17，延迟 41.98 秒，latency_unknown=false，开工行 13:41:18 落账两行齐；交付行未投不冒充，不自销账。

## 回填前缺口（亲数）
- 代码在：index.html `#core .brain-spin{animation:brainSpin 24s linear infinite}`、`@keyframes brainSpin{to{transform:rotate(360deg)}}`、prefers-reduced-motion 停；app.js brainSpin 9 处、setBrainSpin/brainSpinBoard 在。
- 图纸不在：blueprint-rulings-full 28,843B 旋转=0、brainSpin=0；BLUEPRINT-POINTER 1,200B 旋转=0、brainSpin=0；hot-sense 设计 6,772B 同为 0。REPORT 有「中心大脑旋转永不换」1 处。

## 回填（sb434 工作树，未推仓）
- blueprint-rulings-full 贾维斯定版行：中心大脑旋转永不换（brainSpin 24s linear infinite、rotate(360deg)，prefers-reduced-motion 时停）→ 28,933B，旋转=1、brainSpin=1，sha256 前缀 88dbaceac7f1。
- BLUEPRINT-POINTER 核对口径：中心大脑旋转永不换（brainSpin 24s、rotate(360deg)）→ 1,242B，旋转=1、brainSpin=1，sha256 前缀 9bca7458a679。
- git diff 2 文件各 1 行。

## 复跑
- verify.py exit 0：93/93、5/5 verdict=过，deployed=False charged=False sellable=0，brain_spin PASS。

## 缺口谁动
- 主席整批推仓；BLUEPRINT-POINTER 字节变，evidence.json 须重生对版后才销账；截图仍旧图不能证现貌；掌舵人不用动手。

边界：只回填图纸两行+复跑+落件，未部署收费，未推仓发信，未碰生产/D1/凭证，未删件。
