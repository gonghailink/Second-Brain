#!/usr/bin/env python3
import os,sys,subprocess,tempfile,shutil
ROOT=os.path.expanduser('~/workspace/sb434'); WIKI=os.path.expanduser('~/workspace/custom-skills/obsidian-wiki-brain/wiki')
PATCH=os.path.join(WIKI,'lang-entry-removal-20261227.patch')
def check():
    tmp=tempfile.mkdtemp()
    try:
        for f in ['public/index.html','public/js/i18n.js','public/js/cockpit-en-labels.js']:
            dst=os.path.join(tmp,f); os.makedirs(os.path.dirname(dst),exist_ok=True); shutil.copy(os.path.join(ROOT,f),dst)
        r=subprocess.run(['git','apply','--check',PATCH],cwd=tmp,capture_output=True,text=True)
        if r.returncode: return False,f'apply-check fail {r.stderr[:200]}'
        subprocess.run(['git','apply',PATCH],cwd=tmp,check=True)
        txt=''.join(open(os.path.join(tmp,f)).read() for f in ['public/index.html','public/js/i18n.js','public/js/cockpit-en-labels.js'])
        idx=open(os.path.join(tmp,'public/index.html')).read()
        tests=[('locale-toggle 0','locale-toggle' not in txt),('data-locale-val 0','data-locale-val' not in txt),('settings entry 1',idx.count('setting-ui-language-row')==1),('dropdown options 12',idx.count('<option')>=12),('theme-toggle kept','theme-toggle' in idx)]
        bad=[n for n,ok in tests if not ok]
        return (not bad), f"{len(tests)-len(bad)}/{len(tests)} bad={bad}"
    finally: shutil.rmtree(tmp,ignore_errors=True)
if __name__=='__main__':
    ok,msg=check(); print(msg,'sellable=0'); sys.exit(0 if ok else 1)
