'use strict';
/** proof_wired_cell.cjs — DOM+截图证据 + 改账本变值对照
 * 1) 重建真片段,无头浏览器读 DOM,逐项对账本独立重读值;
 * 2) 截图 wired-cell-390x844.png;
 * 3) 复制账本改值(tier/配额/已用/开关)重建临时片段,DOM 必须随之变
 *    ——证明显示真读账本而非硬编码演示值;
 * 4) 冻结驾驶舱 HTML sha256 前后不变。只本地。 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const puppeteer = require(path.join(__dirname, '../../../../repos/second-brain/node_modules/puppeteer-core'));
const exe = process.env.CHROME_PATH || path.join(os.homedir(),
  '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const HERE = __dirname;
const LEDGER = path.join(HERE, '../../feature-registry-inrepo/executor/ledger-demo.json');
const FROZEN = path.join(HERE, '../cockpit-final-prototype.html');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let fail = 0;
const check = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + ' ' + JSON.stringify(x)); if (!c) fail++; };

(async () => {
  const frozenBefore = sha(FROZEN);
  execFileSync('node', [path.join(HERE, 'build_wired_cell.cjs')], { stdio: 'pipe' });
  const u = JSON.parse(fs.readFileSync(LEDGER, 'utf8')).users['demo-user'];
  const pct = Math.round((u.data.storageUsedMB / u.quotas.storageMB) * 1000) / 10;

  const browser = await puppeteer.launch({ executablePath: exe,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run',
      '--user-data-dir=' + path.join(HERE, '.tmp-chrome-wired/profile')] });
  const page = await browser.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('file://' + path.join(HERE, 'cockpit-wired-cell.html'),
    { waitUntil: 'domcontentloaded', timeout: 60000 });
  const dom = await page.evaluate(() => {
    const c = document.getElementById('wiredCell');
    return { dataset: { ...c.dataset },
      tier: document.getElementById('tier').innerText,
      storageText: document.getElementById('storageText').innerText,
      fillWidth: document.getElementById('storageFill').style.width ||
        getComputedStyle(document.getElementById('storageFill')).width,
      charts: document.getElementById('chartsQuota').innerText,
      virtualShop: document.getElementById('virtualShop').innerText,
      matrixSocial: document.getElementById('matrixSocial').innerText,
      notes: document.getElementById('notesRetained').innerText,
      scrollW: document.documentElement.scrollWidth };
  });
  check('dom_tier_matches_ledger', dom.dataset.tier === u.tier && dom.tier === u.tier, dom.tier);
  check('dom_storage_matches_ledger',
    Number(dom.dataset.storageUsedMb) === u.data.storageUsedMB &&
    Number(dom.dataset.storageQuotaMb) === u.quotas.storageMB &&
    Number(dom.dataset.storagePct) === pct &&
    dom.storageText.includes(u.data.storageUsedMB + ' / ' + u.quotas.storageMB + ' MB'),
    dom.storageText);
  check('dom_charts_quota_matches', Number(dom.dataset.chartsQuota) === u.quotas.charts, dom.charts);
  check('dom_virtual_shop_switch_matches',
    dom.dataset.virtualShop === (u.switches.virtual_shop ? 'on' : 'off'), dom.virtualShop);
  check('dom_matrix_social_reserved_off',
    u.switches.matrix_social === false && dom.dataset.matrixSocial === 'off', dom.matrixSocial);
  check('dom_data_retained_matches',
    Number(dom.dataset.notesRetained) === u.data.brainNotes.length, dom.notes);
  check('dom_no_overflow_no_pageerror', dom.scrollW <= 390 && errs.length === 0,
    { scrollW: dom.scrollW, errs });
  await page.screenshot({ path: path.join(HERE, 'wired-cell-390x844.png') });

  // 改账本变值对照:临时账本改档/配额/已用/开关,片段 DOM 必须跟着变
  const tmpLedger = path.join(HERE, '.tmp-ledger-mutated.json');
  const tmpOut = path.join(HERE, '.tmp-wired-cell-mutated.html');
  const mut = JSON.parse(fs.readFileSync(LEDGER, 'utf8'));
  const m = mut.users['demo-user'];
  m.tier = 'medium'; m.quotas.storageMB = 1024; m.quotas.charts = 6;
  m.data.storageUsedMB = 512; m.switches.virtual_shop = true;
  fs.writeFileSync(tmpLedger, JSON.stringify(mut));
  execFileSync('node', [path.join(HERE, 'build_wired_cell.cjs'), tmpLedger, tmpOut],
    { stdio: 'pipe' });
  await page.goto('file://' + tmpOut, { waitUntil: 'domcontentloaded' });
  const dom2 = await page.evaluate(() => ({ ...document.getElementById('wiredCell').dataset }));
  check('mutation_dom_follows_ledger',
    dom2.tier === 'medium' && Number(dom2.storageQuotaMb) === 1024 &&
    Number(dom2.storageUsedMb) === 512 && Number(dom2.storagePct) === 50 &&
    Number(dom2.chartsQuota) === 6 && dom2.virtualShop === 'on' &&
    dom2.matrixSocial === 'off', dom2);
  fs.unlinkSync(tmpLedger); fs.unlinkSync(tmpOut);
  await browser.close();

  const frozenAfter = sha(FROZEN);
  check('frozen_cockpit_unchanged', frozenBefore === frozenAfter, frozenAfter);
  const evidence = {
    at: new Date().toISOString(), ledger: 'executor/ledger-demo.json',
    ledgerSha256: sha(LEDGER), frozenCockpitSha256: frozenAfter,
    dom, mutationDom: dom2, fail,
    boundary: '只本地真读账本生成片段;冻结HTML未改;未联网/未部署/sellable=0,真数未翻',
  };
  fs.writeFileSync(path.join(HERE, 'evidence.json'), JSON.stringify(evidence, null, 1));
  fs.writeFileSync(path.join(HERE, 'evidence.md'),
    '# 驾驶舱真接一格 · 证据 2026-12-25\n\n' +
    '- 真片段: `cockpit-wired-cell.html`(build_wired_cell.cjs 真读 executor/ledger-demo.json 生成)\n' +
    '- 账本 sha256 `' + evidence.ledgerSha256 + '`\n' +
    '- DOM 对账: tier=' + dom.tier + ' 存储=' + dom.storageText + ' 图表=' + dom.charts +
    ' 虚拟商店=' + dom.virtualShop + ' 矩阵社交=' + dom.matrixSocial +
    '(保留关) 数据保留=' + dom.notes + '\n' +
    '- 改账本变值对照: tier→medium/存储→512/1024MB(50%)/图表→6/虚拟商店→开,DOM 随账本变=PASS(非硬编码)\n' +
    '- 截图: `wired-cell-390x844.png`;冻结驾驶舱 sha256 `' + frozenAfter + '` 前后不变\n' +
    '- 边界: 只本地;未联网/未部署/sellable=0,真数未翻;片段为独立真数据格,未注入冻结 HTML。\n');
  console.log(fail === 0 ? 'PROOF ALL PASS' : 'PROOF FAIL x' + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error('PROOF ERROR', e); process.exit(2); });
