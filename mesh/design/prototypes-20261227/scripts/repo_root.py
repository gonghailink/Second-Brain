#!/usr/bin/env python3
"""仓根相对发现: 环境变量 SB_ROOT 优先, 否则自脚本位置向上找仓标记, 再退 cwd。无本席硬编码路径。"""
import os

def find_repo_root(start=None):
    env = os.environ.get("SB_ROOT")
    if env and os.path.isdir(env):
        return os.path.abspath(env)
    here = os.path.abspath(start or os.path.dirname(os.path.abspath(__file__)))
    cur = here
    for _ in range(12):
        if os.path.isdir(os.path.join(cur, "mesh", "design")) or os.path.isfile(os.path.join(cur, "public", "index.html")):
            return cur
        parent = os.path.dirname(cur)
        if parent == cur:
            break
        cur = parent
    return os.getcwd()

def find_wiki(start=None):
    env = os.environ.get("WIKI_ROOT")
    if env and os.path.isdir(env):
        return os.path.abspath(env)
    here = os.path.abspath(start or os.path.dirname(os.path.abspath(__file__)))
    # 脚本在 wiki/scripts/ 时 wiki 为上一级; 在仓 prototypes/ 时退仓根
    cand = os.path.dirname(here)
    if os.path.basename(here) == "scripts":
        return cand
    return find_repo_root(here)

if __name__ == "__main__":
    print(find_repo_root())
