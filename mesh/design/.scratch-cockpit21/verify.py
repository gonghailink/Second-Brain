#!/usr/bin/env python3
import subprocess, pathlib
H = pathlib.Path(__file__).parent
r = subprocess.run(['python3', str(H/'test_cockpit.py')], capture_output=True, text=True)
print(r.stdout.strip())
if r.stderr.strip():
    print(r.stderr.strip())
checks = [('test_pass', r.returncode == 0),
          ('index_exists', (H/'index.html').is_file()),
          ('app_exists', (H/'app.js').is_file()),
          ('report_exists', (H/'REPORT.md').is_file()),
          ('evidence_exists', (H/'evidence.json').is_file())]
ok = sum(v for _, v in checks)
print(checks)
print(f"{ok}/{len(checks)} cockpit-jarvis27 verdict={'过' if ok==len(checks) else '不过'} deployed=False charged=False sellable=0")
raise SystemExit(0 if ok == len(checks) else 1)
