# 驾驶舱修复线R2证据（slot S2，待指挥官验收不自销账）

认领：第14-26个重复元素id（深查同序：id首次出现序）
`avbd2-out, erp-ias32-offsetting-btn/out, avwtd-check/out, avdcd-btn/out, avwvg-btn/out, dcrpfafra-btn/out, dcrp12r13a-btn/out`（13个，各恰2处）

修法（副本，未直改本体，待主席合并）：
- 保留第一处；第二处元素 id 改 `<id>-dup2`，同步改同 section 内 `getElementById` 引用（每id各1处引用，共26处编辑）
- 第二处多在主席已改名的 `-dup2` 节内（内层id当时未改）；avdcd/dcrpfafra 第二处在异节复用前缀
- 脚本：`cockpit-repair-r2-dup-ids-14-26.mjs`；副本：`/tmp/mothership-cockpit-r2-copy.html`
- 认领序漂移即 assert 停，不盲改

验证（实跑）：
- 副本重复id 75→62（认领13个全唯一，`-dup2` 新名全唯一）
- 非认领id计数零改动；section开闭与本体一致；受影响13节脚本语法全过（bad 0）
- 本体哈希前后一致，未直改

残留（待主席/指挥官裁）：
- `avbd2-btn` 第13个属R1认领，本线未改；其 -dup2 节按钮引用待R1合并后全解
- 同节 localStorage 同键（avbd2/avwtd-selfcheck/avdcd/avwvg/dcrpfafra/dcrp12r13a）只登记未改，是否分键待裁
- productionReady=false，未部署
