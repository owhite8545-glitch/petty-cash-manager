/**
 * Comprehensive Verification Suite for v3 Enhancements (#2, #3, #4, #6, #7)
 *  - #7: Clean Modular Architecture (js/*.js, server whitelist, sw.js precache, 9-tab simplicity)
 *  - #4: Enterprise ERP Modal Dialogs (0 native alert/confirm/prompt calls)
 *  - #2: Smart Overdue Custody Aging Alerts (FIFO post-settlement math, thresholds, WhatsApp)
 *  - #3: Pure-SVG Visual Analytics & Bilingual Print Insights (AR/EN zero-Arabic-leakage check)
 *  - #6: Genuine Styled Multi-Sheet .xlsx Export across ALL tabs + Python zipfile/XML validation
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const os = require('os');
const assert = require('assert');
const { execFileSync } = require('child_process');
const { loadAppBundleSource } = require('./_load_app_bundle');

const ROOT = path.join(__dirname, '..');

console.log('================================================================');
console.log('🚀 V3 UPGRADES VERIFICATION SUITE (#2, #3, #4, #6, #7)');
console.log('================================================================\n');

// ---------------------------------------------------------------------------
// CATEGORY 1: Upgrade #7 — Modular Architecture & Simplicity Guard (No #5)
// ---------------------------------------------------------------------------
console.log('📌 CATEGORY 1: Upgrade #7 — Modular Architecture & Simplicity');

const expectedModules = [
  'js/money-and-format.js',
  'js/i18n-translator.js',
  'js/erp-dialogs.js',
  'js/xlsx-exporter.js',
  'js/aging-alerts.js',
  'js/insights-charts.js',
  'js/print-engine.js'
];

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const serverJs = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

let prevScriptIdx = -1;
for (const mod of expectedModules) {
  const fullPath = path.join(ROOT, mod);
  assert.ok(fs.existsSync(fullPath), `Module file must exist: ${mod}`);
  const scriptIdx = indexHtml.indexOf(`src="${mod}`);
  assert.ok(scriptIdx > prevScriptIdx, `index.html must load ${mod} in deterministic order`);
  prevScriptIdx = scriptIdx;
  assert.ok(serverJs.includes(`'/${mod}'`), `server.js ALLOWED_PUBLIC_FILES must whitelist /${mod}`);
  assert.ok(swJs.includes(`'./${mod}'`), `sw.js ASSETS_TO_CACHE must precache ./${mod}`);
}
const appScriptIdx = indexHtml.indexOf('src="app.js');
assert.ok(appScriptIdx > prevScriptIdx, 'index.html must load app.js after all js/*.js modules');
console.log('  ✓ PASSED: [Test 1] All 7 js/*.js modules exist, load in order, whitelisted in server.js & precached in sw.js');

// Keep exactly 9 top-level nav tabs & ensure Feature #5 (shortcuts / storage meter) was NOT added
const tabButtons = indexHtml.match(/class="nav-tab\b/g) || [];
assert.strictEqual(tabButtons.length, 9, `Must preserve exactly 9 simple top-level tabs (found ${tabButtons.length})`);
assert.ok(!/shortcut|اختصارات لوحة|Ctrl\+Z|Ctrl\+P|storageMeter/i.test(indexHtml), 'Feature #5 (keyboard shortcuts / storage meter) must NOT exist in index.html');
console.log('  ✓ PASSED: [Test 2] Exactly 9 simple top-level tabs preserved & Feature #5 strictly excluded');

// ---------------------------------------------------------------------------
// CATEGORY 2: Upgrade #4 — Enterprise ERP Modal Dialogs (Zero Native Dialogs)
// ---------------------------------------------------------------------------
console.log('\n📌 CATEGORY 2: Upgrade #4 — ERP Dialogs (Zero Native alert/confirm/prompt)');

const filesToScanForNativeDialogs = ['app.js', ...expectedModules.filter(m => m !== 'js/erp-dialogs.js')];
const nativeDialogFindings = [];
for (const rel of filesToScanForNativeDialogs) {
  const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    // Ignore deferredPrompt.prompt() (PWA beforeinstallprompt browser API)
    const stripped = line.replace(/deferredPrompt\.prompt\s*\(/g, '');
    if (/(?:^|[^\w.$])(alert|confirm|prompt)\s*\(/.test(stripped)) {
      nativeDialogFindings.push(`${rel}:${idx + 1}: ${trimmed}`);
    }
  });
}
assert.strictEqual(
  nativeDialogFindings.length,
  0,
  `Expected 0 native browser alert/confirm/prompt calls, found:\n${nativeDialogFindings.join('\n')}`
);
console.log('  ✓ PASSED: [Test 3] Zero native browser alert()/confirm()/prompt() calls remain in app.js & js/*.js');

const requiredDialogIds = [
  'erpSystemDialog',
  'erpSysDialogTitle',
  'erpSysDialogMessage',
  'erpSysDialogInputWrap',
  'erpSysDialogInput',
  'erpSysDialogConfirmBtn',
  'erpSysDialogCancelBtn',
  'erpSysDialogCloseBtn'
];
for (const id of requiredDialogIds) {
  assert.ok(indexHtml.includes(`id="${id}"`), `index.html must contain #${id}`);
}
const erpDialogsMod = require(path.join(ROOT, 'js', 'erp-dialogs.js'));
assert.strictEqual(typeof erpDialogsMod.erpAlert, 'function');
assert.strictEqual(typeof erpDialogsMod.erpConfirm, 'function');
assert.strictEqual(typeof erpDialogsMod.erpPrompt, 'function');
console.log('  ✓ PASSED: [Test 4] #erpSystemDialog markup & erpAlert/erpConfirm/erpPrompt API verified');

// Load full app bundle in VM sandbox for Categories 3, 4, 5
const bundleCode = loadAppBundleSource(ROOT);
let lastBlobBytes = null;
let lastDownloadName = '';

const mockElements = {};
function makeEl(id) {
  if (!mockElements[id]) {
    mockElements[id] = {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      checked: false,
      style: {},
      classList: {
        _set: new Set(),
        add(...cls) { cls.forEach(c => this._set.add(c)); },
        remove(...cls) { cls.forEach(c => this._set.delete(c)); },
        toggle(c, f) { if (f === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); }
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      setAttribute() {},
      getAttribute() { return ''; },
      click() {},
      focus() {},
      select() {},
      appendChild() {},
      removeChild() {},
      remove() {}
    };
  }
  return mockElements[id];
}

const mockDoc = {
  getElementById: (id) => makeEl(id),
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: (tag) => ({
    tagName: String(tag).toUpperCase(),
    href: '',
    download: '',
    style: {},
    click() { lastDownloadName = this.download; },
    appendChild() {},
    remove() {}
  }),
  body: {
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild() {},
    removeChild() {}
  },
  documentElement: { setAttribute() {}, style: {} },
  addEventListener() {}
};

const storageMap = {};
const mockWindow = {
  document: mockDoc,
  localStorage: {
    getItem: (k) => (k in storageMap ? storageMap[k] : null),
    setItem: (k, v) => { storageMap[k] = String(v); },
    removeItem: (k) => { delete storageMap[k]; }
  },
  sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  navigator: { clipboard: { writeText: () => Promise.resolve() } },
  addEventListener() {},
  matchMedia: () => ({ matches: false }),
  URL: {
    createObjectURL: () => 'blob:mock-xlsx',
    revokeObjectURL: () => {}
  },
  Blob: function (parts) {
    lastBlobBytes = parts && parts[0] instanceof Uint8Array ? parts[0] : null;
  }
};

const sandbox = {
  window: mockWindow,
  document: mockDoc,
  localStorage: mockWindow.localStorage,
  sessionStorage: mockWindow.sessionStorage,
  navigator: mockWindow.navigator,
  console,
  setTimeout: (fn) => { if (typeof fn === 'function') fn(); },
  clearTimeout: () => {},
  setInterval: () => {},
  clearInterval: () => {},
  Date, Math, JSON, Number, String, Boolean, Array, Object, RegExp, Map, Set, Promise,
  Uint8Array, Uint32Array, TextEncoder,
  Blob: mockWindow.Blob,
  URL: mockWindow.URL,
  module: { exports: {} },
  exports: {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bundleCode, sandbox);

// ---------------------------------------------------------------------------
// CATEGORY 3: Upgrade #2 — Smart Overdue Custody Aging Alerts
// ---------------------------------------------------------------------------
console.log('\n📌 CATEGORY 3: Upgrade #2 — Overdue Custody Aging Alerts');

const agingData = {
  people: [
    { id: 'p_settled_then_new', num: 1, name: 'محمد سائق', role: 'driver', meta: 'سيارة 11', archived: false },
    { id: 'p_warn_10d', num: 2, name: 'خالد سائق', role: 'driver', meta: 'سيارة 22', archived: false },
    { id: 'p_crit_20d', num: 3, name: 'عمر محاسب', role: 'staff', meta: 'المكتب', archived: false },
    { id: 'p_archived', num: 4, name: 'موظف مؤرشف', role: 'staff', meta: 'سابق', archived: true },
    { id: 'p_notes', num: 94, name: 'ملاحظات', role: 'staff', meta: '', archived: false }
  ],
  entries: {
    '2026-10-01': {
      p_settled_then_new: { cash: 1000, invoice: 0, returnedCash: 0, note: 'سلفة قديمة' },
      p_archived: { cash: 5000, invoice: 0, returnedCash: 0, note: 'قديم' },
      p_notes: { cash: 900, invoice: 0, returnedCash: 0, note: 'ملاحظة' }
    },
    '2026-10-05': {
      p_settled_then_new: { cash: 0, invoice: 1000, returnedCash: 0, note: 'تصفية كاملة' },
      p_crit_20d: { cash: 4000.50, invoice: 0, returnedCash: 0, note: 'مشتريات مشروع' }
    },
    '2026-10-10': {
      p_crit_20d: { cash: 0, invoice: 1000.25, returnedCash: 0, note: 'فاتورة جزئية' }
    },
    '2026-10-15': {
      p_warn_10d: { cash: 2500, invoice: 0, returnedCash: 0, note: 'بترول' }
    },
    '2026-10-16': {
      p_warn_10d: { cash: 0, invoice: 0, returnedCash: 500, note: 'مرتجع كاش' }
    },
    '2026-10-20': {
      p_settled_then_new: { cash: 500, invoice: 0, returnedCash: 0, note: 'سلفة جديدة قبل 5 أيام' }
    }
  }
};

const aging7 = sandbox.computeOverdueCustodyAlerts(agingData, '2026-10-25', 7);
assert.strictEqual(aging7.items.length, 2, 'At +7 days threshold, exactly 2 active people should be flagged');
assert.strictEqual(aging7.criticalCount, 1, '1 critical (+15d) alert expected');
assert.strictEqual(aging7.warningCount, 1, '1 warning (7-14d) alert expected');
assert.strictEqual(aging7.items[0].personId, 'p_crit_20d', 'Most overdue person must sort first');
assert.strictEqual(aging7.items[0].daysOverdue, 20, 'Critical person should be exactly 20 days overdue');
assert.strictEqual(aging7.items[0].openBalance, 3000.25, 'Exact cent math: 4000.50 - 1000.25 = 3000.25');
assert.strictEqual(aging7.items[1].personId, 'p_warn_10d', 'Second overdue person must be p_warn_10d');
assert.strictEqual(aging7.items[1].daysOverdue, 10, 'Warning person should be exactly 10 days overdue');
assert.strictEqual(aging7.items[1].openBalance, 2000, 'Returned cash subtracts from open balance: 2500 - 500 = 2000');
assert.strictEqual(aging7.totalAmount, 5000.25, 'Total overdue amount must equal 3000.25 + 2000 = 5000.25');
console.log('  ✓ PASSED: [Test 5] FIFO post-settlement aging math, archived exclusion & cent precision verified');

const aging15 = sandbox.computeOverdueCustodyAlerts(agingData, '2026-10-25', 15);
assert.strictEqual(aging15.items.length, 1, 'At +15 days threshold, only 20-day critical person remains');
const aging30 = sandbox.computeOverdueCustodyAlerts(agingData, '2026-10-25', 30);
assert.strictEqual(aging30.items.length, 0, 'At +30 days threshold, 0 people flagged');

const waText = sandbox.buildAgingWhatsAppReminder(aging7.items[0]);
assert.ok(waText.includes('عمر محاسب') && waText.includes('3,000.25') && waText.includes('20 يوم'), 'WhatsApp reminder must include name, exact balance, and overdue days');
console.log('  ✓ PASSED: [Test 6] Threshold filtering (+7/+15/+30) & WhatsApp reminder formatting verified');

// ---------------------------------------------------------------------------
// CATEGORY 4: Upgrade #3 — Visual SVG Charts & Bilingual Insights Print
// ---------------------------------------------------------------------------
console.log('\n📌 CATEGORY 4: Upgrade #3 — Pure-SVG Charts & Bilingual Insights Print');

const state = sandbox.state;
state.year = 2026;
state.month = 11;
state.selectedDate = '2026-11-12';
state.data.people = [
  { id: 'p_1', num: 1, name: 'جعفر علي', nameEn: 'Jaafar Ali', role: 'driver', meta: 'سيارة 101', archived: false },
  { id: 'p_2', num: 2, name: 'سامي حسن', nameEn: 'Sami Hassan', role: 'staff', meta: 'المكتب', archived: false }
];
state.data.dailyReceipts = { '2026-01-10': 20000, '2026-11-12': 35000 };
state.data.dailyExtras = { '2026-11-12': { amount: 250, note: 'شاي وضيافة مكتب' } };
state.data.entries = {
  '2026-01-10': { p_1: { cash: 4000, invoice: 3500, returnedCash: 0, note: 'بترول ووقود' } },
  '2026-11-12': {
    p_1: { cash: 6000, invoice: 5200, returnedCash: 0, note: 'صيانة وتصليح ورشة' },
    p_2: { cash: 3000, invoice: 2800, returnedCash: 0, note: 'مشتريات كابلات ومواد كهرباء' }
  }
};
state.data.tankerDeliveries = [
  { id: 't1', date: '2026-11-05', project: 'مشروع لوسيل', liters: 1500, pricePerLiter: 2.05, amount: 3075, invoiceNo: 'INV-101', receiver: 'أحمد', supplier: 'وقود', notes: 'دفعة أولى' },
  { id: 't2', date: '2026-11-12', project: 'مشروع المطار', liters: 2000, pricePerLiter: 2.05, amount: 4100, invoiceNo: 'INV-102', receiver: 'خالد', supplier: 'وقود', notes: 'دفعة ثانية' }
];
state.data.custodyReceipts = [{ id: 'cr1', date: '2026-11-01', amount: 50000, ref: 'CHK-55', note: 'دفعة عهدة' }];
state.data.custodySettlements = [{ id: 'cs1', date: '2026-11-10', period: 'نوفمبر 2026', amount: 18000, ref: 'SET-01', note: 'تصفية أولى' }];
state.data.safeInvoices = [{ id: 'si1', date: '2026-11-11', amount: 12000, ref: 'SAFE-1', note: 'كشف فواتير', status: 'active' }];

const chartStats = sandbox.computeAnnualChartsData(state.data, 2026);
assert.strictEqual(chartStats.yearTotalReceived, 55000, 'Annual received should be 55,000');
assert.strictEqual(chartStats.yearTotalDistributed, 13000, 'Annual distributed to people (4000+6000+3000) = 13,000 — must match Tab 5 KPI (extras excluded)');
assert.ok(chartStats.categories.some(c => c.key === 'petty' && c.amount === 250), 'Daily extras (250) must still appear in the petty expense category');
assert.strictEqual(chartStats.yearTotalInvoices, 11500, 'Annual invoices (3500+5200+2800) = 11,500');
assert.strictEqual(chartStats.peakMonth.m, 11, 'Peak month must be November (11)');
assert.strictEqual(chartStats.dieselProjects.length, 2, '2 diesel projects ranked');
assert.strictEqual(chartStats.dieselProjects[0].project, 'مشروع المطار', 'Highest-cost diesel project must sort first');
assert.strictEqual(chartStats.dieselTotalLiters, 3500, 'Total diesel liters = 3,500');
assert.strictEqual(chartStats.dieselTotalAmount, 7175, 'Total diesel amount = 7,175');
assert.ok(chartStats.categories.length >= 4, 'Categories must detect fuel, maintenance, purchases & petty');
console.log('  ✓ PASSED: [Test 7] computeAnnualChartsData accurately aggregates monthly, diesel & category metrics');

const svgBarAr = sandbox.buildMonthlyBarChartSvg(chartStats, false);
const axisLabels = (svgBarAr.match(/class="chart-axis-text">([^<]+)</g) || []).map(s => s.replace(/.*>/, '').replace('<', ''));
assert.deepStrictEqual(axisLabels, ['0', '2.5K', '5K', '7.5K', '10K'], `Y-axis must use clean exact round ticks (peak 9,000), got ${JSON.stringify(axisLabels)}`);
assert.strictEqual(sandbox.translateFinancialTextToEnglish('مشروع لوسيل'), 'Lusail Project', 'Project names must translate to clean English');
assert.strictEqual(sandbox.translateFinancialTextToEnglish('مشروع الوكرة'), 'Al Wakrah Project', 'Qatar sites must use official English spelling');
assert.ok(!sandbox.translateFinancialTextToEnglish('السداد').includes('Sadd'), 'Whole-word matching must never corrupt words like السداد');
assert.ok(svgBarAr.includes('direction: ltr'), 'Chart SVG must force LTR so axis labels never overlap bars on RTL pages');
const svgDonutEn = sandbox.buildCategoriesDonutSvg(chartStats, true);
assert.ok(svgBarAr.includes('<svg') && !svgBarAr.includes('NaN') && !svgBarAr.includes('undefined'), 'Bar chart SVG must be valid with no NaN');
assert.ok(svgDonutEn.includes('<svg') && !svgDonutEn.includes('NaN') && !svgDonutEn.includes('undefined'), 'Donut chart SVG must be valid with no NaN');

const insightsPrintAr = sandbox.buildCorporatePrintDocumentHtml('insights', 'ar');
const insightsPrintEn = sandbox.buildCorporatePrintDocumentHtml('insights', 'en');
assert.ok(insightsPrintAr.includes('dir="rtl"') && insightsPrintAr.includes('<svg') && insightsPrintAr.includes('تقرير التحليلات المالية'), 'Arabic Insights print must be RTL with official header & SVG charts');
assert.ok(insightsPrintEn.includes('dir="ltr"') && insightsPrintEn.includes('<svg') && insightsPrintEn.includes('EXECUTIVE FINANCIAL ANALYTICS'), 'English Insights print must be LTR with official header & SVG charts');
const leakedArabicInEn = insightsPrintEn.match(/[\u0600-\u06FF]+/g);
assert.strictEqual(leakedArabicInEn, null, `English Insights print must have ZERO Arabic leakage, found: ${JSON.stringify(leakedArabicInEn)}`);
console.log('  ✓ PASSED: [Test 8] Bilingual Insights Print (AR/EN) renders pure SVG with ZERO Arabic leakage in English');

// ---------------------------------------------------------------------------
// CATEGORY 5: Upgrade #6 — Styled Multi-Sheet .xlsx Across ALL Tabs + ZIP/XML Audit
// ---------------------------------------------------------------------------
console.log('\n📌 CATEGORY 5: Upgrade #6 — Genuine Multi-Sheet .xlsx Across All Tabs');

// Inject CWE-1236 formula injection payloads to confirm every tab sanitizes them in .xlsx
state.data.people[0].name = '=HYPERLINK("http://evil.test","Click")';
state.data.entries['2026-11-12'].p_1.note = '+CMD()|calc';
state.data.tankerDeliveries[0].notes = '@SUM(1+1)*cmd';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'petty-xlsx-test-'));
const exportScenarios = [
  { label: 'monthly_ar', setup: () => { state.activeTab = 'monthly'; } },
  { label: 'dispatch_ar', setup: () => { state.activeTab = 'dispatch'; state.dispatchLang = 'ar'; } },
  { label: 'dispatch_en', setup: () => { state.activeTab = 'dispatch'; state.dispatchLang = 'en'; } },
  { label: 'person_ar', setup: () => { state.activeTab = 'person'; state.selectedPersonId = 'p_1'; } },
  { label: 'annual_ar', setup: () => { state.activeTab = 'annual'; state.annualFromMonth = 1; state.annualToMonth = 12; } },
  { label: 'custody_ar', setup: () => { state.activeTab = 'custody'; } },
  { label: 'safe_ar', setup: () => { state.activeTab = 'safe'; state.safeMonth = 11; state.safeShowYear = false; } },
  { label: 'tanker_ar', setup: () => { state.activeTab = 'tanker'; state.tankerLang = 'ar'; state.tankerPeriodFilter = 'year'; } },
  { label: 'tanker_en', setup: () => { state.activeTab = 'tanker'; state.tankerLang = 'en'; state.tankerPeriodFilter = 'year'; } }
];

const generatedFiles = [];
for (const sc of exportScenarios) {
  lastBlobBytes = null;
  lastDownloadName = '';
  sc.setup();
  sandbox.exportCurrentViewToExcel();
  assert.ok(lastBlobBytes && lastBlobBytes.length > 500, `${sc.label}: must produce non-empty .xlsx binary`);
  assert.ok(lastDownloadName.endsWith('.xlsx'), `${sc.label}: filename must end with .xlsx (got ${lastDownloadName})`);
  assert.strictEqual(lastBlobBytes[0], 0x50, `${sc.label}: PKZIP header P`);
  assert.strictEqual(lastBlobBytes[1], 0x4B, `${sc.label}: PKZIP header K`);
  assert.strictEqual(lastBlobBytes[2], 0x03, `${sc.label}: PKZIP header 0x03`);
  assert.strictEqual(lastBlobBytes[3], 0x04, `${sc.label}: PKZIP header 0x04`);
  const outPath = path.join(tmpDir, `${sc.label}.xlsx`);
  fs.writeFileSync(outPath, lastBlobBytes);
  generatedFiles.push({ label: sc.label, path: outPath });
}
console.log(`  ✓ PASSED: [Test 9] All ${exportScenarios.length} tab/language export paths generate valid .xlsx PKZIP files`);

// Verify every single .xlsx archive using Python stdlib zipfile (CRC-32) + XML ElementTree parsing
const pyValidatorPath = path.join(tmpDir, 'validate_all.py');
fs.writeFileSync(pyValidatorPath, [
  'import sys, zipfile, xml.etree.ElementTree as ET',
  'for p in sys.argv[1:]:',
  '    with zipfile.ZipFile(p, "r") as z:',
  '        bad = z.testzip()',
  '        assert bad is None, f"{p}: corrupt zip member {bad}"',
  '        names = z.namelist()',
  '        assert "[Content_Types].xml" in names and "xl/workbook.xml" in names and "xl/styles.xml" in names, f"{p}: missing core OpenXML files"',
  '        sheets = [n for n in names if n.startswith("xl/worksheets/sheet")]',
  '        assert len(sheets) >= 1, f"{p}: no worksheets"',
  '        combined_xml = ""',
  '        for n in names:',
  '            raw = z.read(n).decode("utf-8")',
  '            ET.fromstring(raw)',
  '            combined_xml += raw',
  '        assert ">=" not in combined_xml.replace("<t>&apos;=", ""), f"{p}: unescaped = formula detected"',
  '        if p.endswith("_en.xlsx"):',
  '            assert \'rightToLeft="0"\' in combined_xml, f"{p}: English workbook must have LTR view"',
  '        else:',
  '            assert \'rightToLeft="1"\' in combined_xml, f"{p}: Arabic workbook must have RTL view"',
  'print("ALL_XLSX_VERIFIED_OK:" + str(len(sys.argv) - 1))'
].join('\n'), 'utf8');

const pyOut = execFileSync('python', [pyValidatorPath, ...generatedFiles.map(f => f.path)], { encoding: 'utf8' });
assert.ok(pyOut.includes(`ALL_XLSX_VERIFIED_OK:${generatedFiles.length}`), `Python OpenXML validation failed: ${pyOut}`);
console.log(`  ✓ PASSED: [Test 10] Python zipfile CRC-32 + XML ElementTree + RTL/LTR + CWE-1236 verified on all ${generatedFiles.length} .xlsx workbooks`);

// Clean up temp files
fs.rmSync(tmpDir, { recursive: true, force: true });

console.log('\n================================================================');
console.log('🏁 V3 UPGRADES TEST RESULTS: 10 / 10 TESTS PASSED (100%)');
console.log('✅ ALL 5 UPGRADES (#2, #3, #4, #6, #7) VERIFIED END-TO-END');
console.log('================================================================\n');
