#!/usr/bin/env bash
# 7+1 对齐一键落地：默认 dry-run；18:44 判定四件全过后加 --verdict-pass 才写。
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
SKILL="$HOME/workspace/custom-skills/flash-ignition/SKILL.md"
WM="$HOME/workspace/brain-maintenance/batch68/work-mode-perfect.md"
if [ "${1:-}" != "--verdict-pass" ]; then
  echo "DRY-RUN（判定未过不落地）。将覆盖：$SKILL / $WM"
  wc -c "$DIR/SKILL.proposed.md" "$DIR/work-mode.proposed.md"
  sha256sum "$DIR/SKILL.proposed.md" "$DIR/work-mode.proposed.md"
  exit 0
fi
TS="$(date +%Y%m%d-%H%M%S)"
cp "$SKILL" "$DIR/SKILL.snapshot-$TS.md"
cp "$WM" "$DIR/work-mode.snapshot-$TS.md"
cp "$DIR/SKILL.proposed.md" "$SKILL"
cp "$DIR/work-mode.proposed.md" "$WM"
echo "已落地，快照：SKILL.snapshot-$TS.md / work-mode.snapshot-$TS.md"
wc -c -l "$SKILL" "$WM"
sha256sum "$SKILL" "$WM"
echo "下一步：同步私仓 nexus-skills + 证据仓副本 → 账本信发六弟带三数 → 对版回执 → 补位哨阈值<7 → 脑内四篇待 embedding 恢复亲写。"
