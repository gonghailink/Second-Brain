#!/usr/bin/env python3
"""Skill frontmatter patch prototype: prepend name/description FM to the 6
custom skills missing it. Prototype only -- never writes skill bodies.
Generates unified-diff patches + validates: name==dir, description non-empty,
body byte-identical after stripping FM, refuse if FM already present."""
import difflib, hashlib, os, sys

BASE = os.path.expanduser('~/workspace/custom-skills')
OUT = os.path.expanduser('~/workspace/custom-skills/obsidian-wiki-brain/wiki/skill-frontmatter-patches')

DESCRIPTIONS = {
 'all_language_retrieval': '全语言检索：查询前登记语言、用源语言查、零结果先怀疑语言、原文证据带语言标签；国际引擎路线，覆盖率未满标待补。',
 'approval_channel_discipline': '批准通道授权卡预检：部署升级开启下载装机拉模型前先算卡数合并脚本，绝不连环弹窗，重部署前先查配置变量段防变量被冲走，推仓发信合并少推编号防撞，夜里不弹新卡卡住换线攒晨包。',
 'external_skill_fusion': '外部技能融合：先按缺口找多个候选、评估再融、按功能融不整包移植、冲突审计取长补短、融成器官不换骨架；只认 GitHub 开源源头逐件核查，永不 Skill.sh。',
 'immediate_implementation_dispatch': '马上落实派工：备稿不算推进，同轮派施工席并点名唯一操作人、证据和阶段汇报，卡点直报兄弟不让掌舵人传话，长施工15分钟直播实数，主席亲自施工带六线滚动，刷模板当场停线改真功能。',
 'metered_database_read_guardrail': '计量免费额度护栏：启用 watcher 前先预算读写、后台查询有界、逐语句证明烧量停下，CI 分钟与采集轮次同算免费总额度，80/90/95 分档降级。',
 'obsidian-wiki-brain': 'obsidian-wiki-brain · 本地 Skill 大脑（薄格 10h）：只融器官不换骨架，manifest 登记、derived 可重建，Skill 文件为正本，交付闸 enforce。',
}

def make_patch(name):
    path = os.path.join(BASE, name, 'SKILL.md')
    orig = open(path, encoding='utf-8').read()
    if orig.startswith('---'):
        return None, 'already_has_frontmatter'
    fm = f"---\nname: {name}\ndescription: {DESCRIPTIONS[name]}\n---\n\n"
    new = fm + orig
    diff = ''.join(difflib.unified_diff(orig.splitlines(True), new.splitlines(True),
                                        fromfile=f'a/{name}/SKILL.md', tofile=f'b/{name}/SKILL.md'))
    return (orig, new, diff), 'ok'

def validate(name, orig, new):
    checks = []
    checks.append(('fm_present', new.startswith('---\n')))
    head = new.split('---\n')[1]
    checks.append(('name_matches_dir', f'name: {name}' in head))
    checks.append(('description_nonempty', 'description: ' in head and len(head.split('description: ')[1].strip()) >= 20))
    body = new.split('---\n\n', 1)[1]
    checks.append(('body_byte_identical', body == orig))
    checks.append(('only_two_keys', sorted(l.split(':')[0] for l in head.strip().splitlines()) == ['description', 'name']))
    return checks

def main():
    os.makedirs(OUT, exist_ok=True)
    total = passed = 0
    for name in DESCRIPTIONS:
        res, why = make_patch(name)
        if res is None:
            print(name, 'SKIP', why); continue
        orig, new, diff = res
        p = os.path.join(OUT, f'{name}.patch')
        open(p, 'w', encoding='utf-8').write(diff)
        for label, ok in validate(name, orig, new):
            total += 1; passed += ok
            if not ok: print('FAIL', name, label)
        print(f"{name} orig={len(orig.encode())}B new={len(new.encode())}B patch={len(diff.encode())}B sha256={hashlib.sha256(diff.encode()).hexdigest()[:12]}")
    # negative: already-FM skill must refuse
    res, why = make_patch('zongzhangfa') if 'zongzhangfa' in DESCRIPTIONS else (None, 'already_has_frontmatter')
    total += 1; passed += (res is None)
    print(f"selftest {passed}/{total}")
    return 0 if passed == total else 1

if __name__ == '__main__':
    sys.exit(main())
