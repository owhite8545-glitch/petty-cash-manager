/**
 * tests/security_and_bugfix_audit.test.js
 * Permanent Regression Suite for Full-Spectrum Security, CSP, Accounting, PWA & UX Audit Fixes
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = require('../app.js');

const ROOT = path.join(__dirname, '..');
const { loadAppBundleSource } = require('./_load_app_bundle.js');
const appJsSource = loadAppBundleSource(ROOT);
const indexHtmlSource = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJsSource = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const vercelIgnore = fs.readFileSync(path.join(ROOT, '.vercelignore'), 'utf8');
const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const manifestJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

console.log('================================================================');
console.log('🛡️ SECURITY, CSP, DATA INTEGRITY & UX AUDIT REGRESSION SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✓ PASSED: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAILED: ${name}`);
    console.error(`     Error: ${err.message}`);
    failed++;
  }
}

runTest('[Test 1] Voucher & Person Empty-State Printouts escape XSS payloads in both AR & EN', () => {
  const payload = '<img src=x onerror=alert(1)>"><svg/onload=alert(2)>';
  const data = app.createCleanData();
  data.people = [
    { id: 'p_xss', num: 1, name: `جعفر ${payload}`, nameEn: `Jaafar ${payload}`, role: 'driver', meta: payload, archived: false }
  ];
  app.state.data = data;
  app.state.year = 2026;
  app.state.month = 11;
  app.state.selectedDate = '2026-11-12';
  app.state.selectedPersonId = 'p_xss';
  app.state.voucherPersonId = 'p_xss';

  for (const rep of ['voucher', 'person']) {
    for (const lang of ['ar', 'en']) {
      const html = app.buildCorporatePrintDocumentHtml(rep, lang, {});
      assert(!html.includes('<img src=x'), `Raw <img> XSS leaked in ${rep}/${lang}`);
      assert(!html.includes('<svg/onload'), `Raw <svg> XSS leaked in ${rep}/${lang}`);
    }
  }
});

runTest('[Test 2] CSP-Safe Calculator Parser evaluates arithmetic accurately without eval/Function', () => {
  assert.strictEqual(app.evaluateArithmeticExpression('500 + 250'), 750);
  assert.strictEqual(app.evaluateArithmeticExpression('12.5 * 4 - 10 / 2'), 45);
  assert.strictEqual(app.evaluateArithmeticExpression('(100 + 50) × 2 ÷ 3'), 100);
  assert.strictEqual(app.evaluateArithmeticExpression('-50 + 20.25'), -29.75);
  assert.ok(Number.isNaN(app.evaluateArithmeticExpression('10 / 0')), 'Division by zero must return NaN');
  assert.ok(Number.isNaN(app.evaluateArithmeticExpression('alert(1)')), 'Code injection must return NaN');
  assert.ok(Number.isNaN(app.evaluateArithmeticExpression('1..2 + 3')), 'Double decimal must return NaN');
  assert(!/\bFunction\s*\(/.test(appJsSource), 'app.js must NOT use Function(...) (blocked by CSP script-src self)');
  assert(!/\beval\s*\(/.test(appJsSource), 'app.js must NOT use eval(...) (blocked by CSP script-src self)');
});

runTest('[Test 3] validateBackupPayload preserves dailyExtras.note and legacy dailyExtras.description', () => {
  const backup = {
    people: [{ id: 'p_1', num: 1, name: 'سائق 1', role: 'driver' }],
    dailyExtras: {
      '2026-11-12': { amount: 250, note: 'نثريات وضيافة المكتب', excludeFromCompany: false },
      '2026-11-13': { amount: 100, description: 'ملاحظة نسخة قديمة', excludeFromCompany: true }
    }
  };
  const validated = app.validateBackupPayload(backup);
  assert.strictEqual(validated.dailyExtras['2026-11-12'].note, 'نثريات وضيافة المكتب');
  assert.strictEqual(validated.dailyExtras['2026-11-12'].amount, 250);
  assert.strictEqual(validated.dailyExtras['2026-11-13'].note, 'ملاحظة نسخة قديمة');
  assert.strictEqual(validated.dailyExtras['2026-11-13'].excludeFromCompany, true);
});

runTest('[Test 4] validateBackupPayload recursively rejects nested prototype pollution keys', () => {
  const nestedProto1 = JSON.parse('{"people":[{"id":"p1","name":"A"}],"entries":{"__proto__":{"polluted":true}}}');
  assert.throws(() => app.validateBackupPayload(nestedProto1), /Prototype Pollution/);

  const nestedProto2 = JSON.parse('{"people":[{"id":"p1","name":"A"}],"safeInvoices":[{"id":"s1","date":"2026-11-01","amount":100,"constructor":{"prototype":{"x":1}}}]}');
  assert.throws(() => app.validateBackupPayload(nestedProto2), /Prototype Pollution/);
});

runTest('[Test 5] validateBackupPayload enforces monetary bounds and skips corrupted transaction rows', () => {
  const payload = {
    people: [{ id: 'p1', num: 1, name: 'Test' }],
    entries: {
      '2026-11-01': { p1: { cash: -50, invoice: 'NaN', returnedCash: 999999999999, note: 'keep' } }
    },
    custodyReceipts: [
      { date: 'bad-date', amount: -500 },
      { date: '2026-11-01', amount: 1000, ref: 'OK' }
    ]
  };
  const validated = app.validateBackupPayload(payload);
  assert.strictEqual(validated.entries['2026-11-01'].p1.cash, 0);
  assert.strictEqual(validated.entries['2026-11-01'].p1.invoice, 0);
  assert.strictEqual(validated.entries['2026-11-01'].p1.returnedCash, 0, 'Extreme returnedCash above 1B cap must be rejected');
  assert.strictEqual(validated.custodyReceipts.length, 1, 'Corrupted bad-date & negative custodyReceipt must be skipped');
  assert.strictEqual(validated.custodyReceipts[0].ref, 'OK');
});

runTest('[Test 6] formatCsvCell neutralizes formula triggers even after leading spaces or newlines', () => {
  assert.strictEqual(app.formatCsvCell('=1+1'), '"\'=1+1"');
  assert.strictEqual(app.formatCsvCell(' =cmd|calc'), '"\' =cmd|calc"');
  assert.strictEqual(app.formatCsvCell('\n=SUM(A1:A5)'), '"\'\n=SUM(A1:A5)"');
  assert.strictEqual(app.formatCsvCell('\t+1+1'), '"\'\t+1+1"');
  assert.strictEqual(app.formatCsvCell('  @SUM(1,2)'), '"\'  @SUM(1,2)"');
  assert.strictEqual(app.formatCsvCell('مشروع الدوحة'), '"مشروع الدوحة"');
});

runTest('[Test 7] getLocalTodayDateKey uses local calendar date & zero UTC toISOString() date-key bugs remain', () => {
  const afterMidnightLocal = new Date(2026, 10, 12, 0, 30, 0); // 00:30 local on Nov 12, 2026
  assert.strictEqual(app.getLocalTodayDateKey(afterMidnightLocal), '2026-11-12');
  assert(!/toISOString\(\)\.(split|slice)/.test(appJsSource), 'app.js must not slice UTC toISOString() for local business dates');
});

runTest('[Test 8] Deployment, HSTS, Service Worker offline fallback, PWA manifest, window.open & Windows flag cleanup', () => {
  assert(vercelIgnore.includes('SESSION_HANDOFF.md') && vercelIgnore.includes('*.md') && vercelIgnore.includes('.neon/'), '.vercelignore must block handoff docs, markdown, and .neon');
  const allHeaders = vercelJson.headers[0].headers.map(h => h.key);
  assert(allHeaders.includes('Strict-Transport-Security'), 'vercel.json must enforce HSTS');
  assert(allHeaders.includes('X-Permitted-Cross-Domain-Policies'), 'vercel.json must set X-Permitted-Cross-Domain-Policies');
  assert(JSON.stringify(vercelJson.redirects).includes('SESSION_HANDOFF'), 'vercel.json redirects must block SESSION_HANDOFF docs');

  assert(swJsSource.includes('ignoreSearch: true'), 'sw.js must match cached assets ignoring ?v= query strings offline');
  assert(swJsSource.includes('isSameOrigin'), 'sw.js must guard cache writes to same-origin requests');
  assert(!swJsSource.includes("caches.match('./index.html') || caches.match('./')"), 'sw.js must not use broken Promise || fallback');

  assert.strictEqual(manifestJson.dir, 'rtl');
  assert.strictEqual(manifestJson.lang, 'ar');
  assert(manifestJson.icons[0].src.includes('heliopolis-logo-transparent.png'), 'manifest.json must use real PNG logo');

  assert(!/[\uD83C][\uDDE6-\uDDFF][\uD83C][\uDDE6-\uDDFF]/.test(indexHtmlSource), 'index.html must contain zero broken Windows regional flag emojis');
  assert(indexHtmlSource.includes('href="assets/heliopolis-logo-transparent.png"'), 'index.html favicon must use official Heliopolis PNG');
  assert(appJsSource.includes("window.open(waUrl, '_blank', 'noopener,noreferrer')"), 'window.open must include noopener,noreferrer');
});

runTest('[Test 9] deletePersonPermanently safely deletes empty person and supports instant Undo recovery', () => {
  const data = app.createCleanData();
  data.people = [
    { id: 'p_keep', num: 1, name: 'جعفر', role: 'staff', meta: '', archived: false },
    { id: 'p_empty', num: 2, name: 'اسم مضاف بالغلط', role: 'driver', meta: '', archived: false }
  ];
  app.state.data = data;
  app.saveState(true);

  const stats = app.getPersonHistoryStats('p_empty');
  assert.strictEqual(stats.entryCount, 0);

  const res = app.deletePersonPermanently('p_empty', false);
  assert.strictEqual(res.deletedName, 'اسم مضاف بالغلط');
  assert.strictEqual(app.state.data.people.length, 1);

  // Undo must restore deleted person
  app.performUndo();
  assert.strictEqual(app.state.data.people.length, 2);
  assert(app.state.data.people.some(p => p.id === 'p_empty'), 'Undo must restore deleted empty person');
});

runTest('[Test 10] deletePersonPermanently guards persons with history unless removeEntries=true, cleans orphan entries & supports Undo', () => {
  const data = app.createCleanData();
  data.people = [
    { id: 'p_1', num: 1, name: 'جعفر', role: 'staff', meta: '', archived: false },
    { id: 'p_hist', num: 2, name: 'سائق تجريبي', role: 'driver', meta: 'سيارة 5', archived: false }
  ];
  data.entries['2026-11-12'] = {
    p_hist: { cash: 1500, invoice: 500, returnedCash: 200, note: 'سلفة تجريبية' }
  };
  app.state.data = data;
  app.saveState(true);

  const stats = app.getPersonHistoryStats('p_hist');
  assert.strictEqual(stats.entryCount, 1);
  assert.strictEqual(stats.totalCash, 1500);
  assert.strictEqual(stats.totalInvoice, 500);
  assert.strictEqual(stats.totalReturned, 200);

  // Without explicit removeEntries=true, must refuse
  assert.throws(() => app.deletePersonPermanently('p_hist', false), /لا يمكن حذف شخص لديه حركات مالية/);
  assert.strictEqual(app.state.data.people.length, 2);

  // With explicit removeEntries=true, removes person AND cleans orphan entries
  const res = app.deletePersonPermanently('p_hist', true);
  assert.strictEqual(res.removedEntriesCount, 1);
  assert.strictEqual(app.state.data.people.length, 1);
  assert.strictEqual(app.state.data.entries['2026-11-12'], undefined, 'Orphan empty date entry must be cleaned');

  // Undo restores BOTH person and exact historical entry
  app.performUndo();
  assert.strictEqual(app.state.data.people.length, 2);
  assert.strictEqual(app.state.data.entries['2026-11-12'].p_hist.cash, 1500);
});

console.log('\n================================================================');
console.log(`🏁 SECURITY & BUGFIX REGRESSION RESULTS: ${passed} / ${passed + failed} TESTS PASSED`);
console.log('================================================================');
if (failed > 0) process.exit(1);
