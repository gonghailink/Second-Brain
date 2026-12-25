# CI en-labels 族真修（2026-12-25，只本地 worktree，未推仓）

**复现**：基线 origin/main `addc4bc15` + datebomb/team-mode/dashboard/hardcoded-color/backdrop-fullscreen 五补丁，
`test/unit/cockpit-en-labels.test.ts` **1 failed / 5 passed**：
"every hardcoded Chinese label in all client js translates to zero CJK" 坏段 **204**。

**根因**：新器官硬编码中文未入词表——背景（全息/星云/磨砂/我的图片）、智能语音意图（听歌/看视频/导航/记忆/项目/团队）、
智能家居（电视/客厅/音量/投屏）、语音识别提示、顶栏城市（上海/北京/台北/新加坡等）。
既有 glossary 只有旧器官词，长段被逐词碎译残 CJK（如 台北→"units 北"、新加坡→"new 加坡"）。

**修法**（1 文件 +69 行）：`src/lib/cockpit-en-labels-core.ts` glossary 补 **204 条**全段译文
（与坏段一一对应、零重复键），最长优先替换天然先命中全段。未改测试、未弱化断言；
客户端 `cockpit-en-labels.js` 词表走后端 payload，自动跟随。

**验证**：
- 五补丁叠加 worktree：en-labels **6/6** + i18n-core **11/11** passed
- 干净 origin worktree 独立 `git apply --check` 过、apply 后 en-labels **6/6 passed**
- 补丁与前五补丁无重叠，可独立 apply 于 origin

**实物**：`en-labels.patch`（10,604B，1 文件）+ 本证据。

**诚实边界**：其余族（hashtags 性能/eval privacy 等）未在本格；CI 全绿未成。主席亲推。
