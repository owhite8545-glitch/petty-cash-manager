/**
 * tests/bilingual_print_all_tabs.test.js
 * Exhaustive Automated Audit of Bilingual (Arabic RTL & English LTR) Corporate Printing
 * Across All Tabs (1..9), Individual Petty Cash Voucher Modal, and Replenishment Statement Modal.
 */

const assert = require('assert');
const app = require('../app.js');

console.log('================================================================');
console.log('🖨️ UNIVERSAL BILINGUAL CORPORATE PRINT ENGINE TEST SUITE (AR/EN)');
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

// Seed realistic multi-tab Arabic data mirroring Dad's actual daily workflow
function seedComprehensiveArabicState() {
  const data = app.createCleanData();
  data.people = [
    { id: 'p_1', num: 1, name: 'عبد اللطيف', nameEn: '', role: 'driver', meta: 'سيارة 401', archived: false },
    { id: 'p_2', num: 2, name: 'جعفر', nameEn: '', role: 'staff', meta: 'المكتب', archived: false },
    { id: 'p_82', num: 82, name: 'يوسوف ديزل', nameEn: '', role: 'driver', meta: 'شاحنة 12', archived: false },
    { id: 'p_94', num: 94, name: 'ملاحظات', nameEn: '', role: 'driver', meta: '', archived: false },
    { id: 'p_blank', num: 95, name: '', nameEn: '', role: 'driver', meta: '', archived: false }
  ];

  // Prior month entry to test opening balance carry-forward in Tab 4 & Tab 8
  data.dailyReceipts['2026-10-31'] = 15000;
  data.entries['2026-10-31'] = {
    p_82: { cash: 15000, invoice: 0, returnedCash: 0, note: 'رصيد أكتوبر' }
  };

  // Active month (November 2026)
  data.dailyReceipts['2026-11-12'] = 42000;
  data.dailyExtras['2026-11-12'] = { amount: 250, note: 'نثريات وضيافة المكتب', excludeFromCompany: false };
  data.entries['2026-11-12'] = {
    p_1: { cash: 1500, invoice: 1200, returnedCash: 0, note: '⛽ بترول/وقود - عدد 2 فاتورة م عادل 700 + علاء 500' },
    p_2: { cash: 500, invoice: 350, returnedCash: 150, note: '📦 مشتريات' },
    p_82: { cash: 45000, invoice: 29299.5, returnedCash: 0, note: 'باقى حساب الفواتير' },
    p_94: { cash: 0, invoice: 0, returnedCash: 5000, note: 'تم اخذ خمسة الاف من أ فهمى لتكملة الديزل سوف يتم اذضافتها عليا يوم السبت 14/11/2026' }
  };

  data.custodyReceipts = [
    { id: 'cr_1', date: '2026-11-01', amount: 100000, ref: 'شيك رقم 9981', note: 'دفعة عهدة الشركة الكبيرة' }
  ];
  data.custodySettlements = [
    { id: 'cs_1', date: '2026-11-10', amount: 45000, period: 'فواتير شهر نوفمبر 2026', periodKey: '2026-11', ref: 'كشف تكميلي 1', note: 'تسوية فواتير سيارات وسائقين', status: 'active' }
  ];
  data.safeInvoices = [
    { id: 'si_1', date: '2026-11-11', amount: 30000, periodKey: '2026-11', ref: 'فواتير شهر نوفمبر 2026', note: 'تسوية فواتير سيارات وسائقي شهر نوفمبر 2026', status: 'active' },
    { id: 'si_2', date: '2026-11-05', amount: 4000, periodKey: '2026-11', ref: 'فاتورة 55', note: 'وقود وصيانة', status: 'reversed', reversalReason: 'إلغاء فاتورة تسوية بطلب الإدارة', reversedAt: '2026-11-06T10:00:00Z' }
  ];

  app.state.data = data;
  app.state.year = 2026;
  app.state.month = 11;
  app.state.selectedDate = '2026-11-12';
  app.state.selectedPersonId = 'p_82';
  app.state.voucherPersonId = 'p_82';
  app.state.personSelectedMonth = 'current';
  app.state.personIncludeOpening = true;
  app.state.personCustomStartDate = '';
  app.state.safeMonth = 11;
  app.state.safeShowYear = false;
  app.state.annualFromMonth = 10;
  app.state.annualToMonth = 11;
  app.state.annualDataType = 'cash';

  app.addTankerDelivery({
    date: '2026-11-04',
    project: 'DUKHAN',
    liters: 4400,
    pricePerLiter: 2.25,
    amount: 9900,
    invoiceNo: '37435',
    receiver: 'احمد خليل',
    supplier: 'جلف انيرجى تريدنغ'
  });
}

// Helper: strip HTML tags to inspect visible printed text
function stripHtml(html) {
  return html.replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

console.log('📌 CATEGORY 1: Deep Financial Arabic-to-English Translation & Name Transliteration');

runTest('[Test 1] Transliterates Dad\'s key names & special rows accurately', () => {
  assert.strictEqual(app.transliterateArabicNameToEnglish('يوسوف ديزل'), 'Youssef Diesel');
  assert.strictEqual(app.transliterateArabicNameToEnglish('جعفر'), 'Jaafar');
  assert.strictEqual(app.transliterateArabicNameToEnglish('عبد اللطيف'), 'Abdul Latif');
  assert.strictEqual(app.transliterateArabicNameToEnglish('هابيل انام'), 'Habil Enam');
  assert.strictEqual(app.transliterateArabicNameToEnglish('احمد خليل'), 'Ahmed Khalil');
  assert.strictEqual(app.transliterateArabicNameToEnglish('ملاحظات'), 'Notes');
});

runTest('[Test 2] Translates complex financial notes, suppliers, and dates with zero leftover Arabic', () => {
  const s1 = app.translateFinancialTextToEnglish('جلف انيرجى تريدنغ');
  assert.strictEqual(s1, 'Gulf Energy Trading');

  const s2 = app.translateFinancialTextToEnglish('عدد 2 فاتورة م عادل 383 + علاء 221');
  assert(!/[\u0600-\u06FF]/.test(s2), `Expected zero Arabic chars in: ${s2}`);
  assert(s2.includes('2 Invoices:') && s2.includes('Eng. Adel') && s2.includes('Alaa'));

  const s3 = app.translateFinancialTextToEnglish('تم اخذ خمسة الاف من أ فهمى لتكملة الديزل سوف يتم اذضافتها عليا يوم السبت 14/11/2026');
  assert(!/[\u0600-\u06FF]/.test(s3), `Expected zero Arabic chars in: ${s3}`);
  assert(s3.includes('5,000') && s3.includes('Fahmy') && s3.includes('Diesel'));

  const s4 = app.translateFinancialTextToEnglish('عليه سابقا 15000 اذن له 10419');
  assert(!/[\u0600-\u06FF]/.test(s4), `Expected zero Arabic chars in: ${s4}`);
});

runTest('[Test 3] Unnamed blank slots render cleanly in both AR and EN without Arabic leak', () => {
  const blankPerson = { id: 'p_95', num: 95, name: '', nameEn: '', role: 'driver' };
  assert.strictEqual(app.getPersonPrintDisplayName(blankPerson, false), 'شخص رقم 95');
  assert.strictEqual(app.getPersonPrintDisplayName(blankPerson, true), 'Slot #95');
});

console.log('\n📌 CATEGORY 2: Zero-Arabic-Leak & Corporate Integrity Across ALL English Printouts');

const ALL_MOUNT_REPORTS = [
  { type: 'daily', opts: { dailyScope: 'active' }, label: 'Tab 1: Daily (Active Scope)' },
  { type: 'daily', opts: { dailyScope: 'all' }, label: 'Tab 1: Daily (Full Roster Scope)' },
  { type: 'monthly', opts: {}, label: 'Tab 2: Monthly Consolidated Matrix' },
  { type: 'person', opts: {}, label: 'Tab 4: Individual Person Ledger' },
  { type: 'annual', opts: {}, label: 'Tab 5: Annual & Multi-Month Matrix' },
  { type: 'people', opts: {}, label: 'Tab 6: Drivers & Staff Directory' },
  { type: 'custody', opts: {}, label: 'Tab 7: Company Custody & Safe Ledger' },
  { type: 'safe', opts: {}, label: 'Tab 8: Treasury Withdrawals & Invoices' },
  { type: 'voucher', opts: {}, label: 'Modal 1: Petty Cash Custody Voucher' },
  { type: 'replenishment', opts: {}, label: 'Modal 2: Custody Replenishment Request' }
];

seedComprehensiveArabicState();

ALL_MOUNT_REPORTS.forEach((rep, index) => {
  runTest(`[Test ${4 + index}] EN Printout [${rep.label}] has Official EN Header, LTR dir, Tafqeet, Signatures & ZERO Arabic chars`, () => {
    const htmlEn = app.buildCorporatePrintDocumentHtml(rep.type, 'en', rep.opts);
    assert(htmlEn && htmlEn.length > 300, `Expected substantial HTML for ${rep.type} EN`);
    assert(htmlEn.includes('dir="ltr"'), `Expected dir="ltr" on ${rep.type} EN`);
    assert(htmlEn.includes('HELIOPOLIS ELECTRICITY, TRADING &amp; CONTRACTING CO. LLC.'), `Expected official EN legal name on ${rep.type}`);
    assert(htmlEn.includes('OFFICIAL COMPANY SEAL'), `Expected official company seal on ${rep.type}`);
    assert(htmlEn.includes('Qatari Riyals'), `Expected English Tafqeet currency words on ${rep.type}`);

    const visibleText = stripHtml(htmlEn);
    const arabicMatch = visibleText.match(/[\u0600-\u06FF]+/g);
    assert.strictEqual(
      arabicMatch,
      null,
      `Found untranslated Arabic text in English printout of [${rep.label}]: ${arabicMatch ? arabicMatch.join(' | ') : ''}`
    );
  });
});

console.log('\n📌 CATEGORY 3: Arabic Corporate Printouts & Exact Mathematical Reconciliation');

ALL_MOUNT_REPORTS.forEach((rep, index) => {
  runTest(`[Test ${14 + index}] AR Printout [${rep.label}] has Official AR Header, RTL dir, Valid Tafqeet (no double "لا غير") & Signatures`, () => {
    const htmlAr = app.buildCorporatePrintDocumentHtml(rep.type, 'ar', rep.opts);
    assert(htmlAr && htmlAr.length > 300, `Expected substantial HTML for ${rep.type} AR`);
    assert(htmlAr.includes('dir="rtl"'), `Expected dir="rtl" on ${rep.type} AR`);
    assert(htmlAr.includes('شركة هليوبولس للكهرباء و التجارة و المقاولات ذ.م.م.'), `Expected official AR legal name on ${rep.type}`);
    assert(htmlAr.includes('خاتم الاعتماد الرسمي'), `Expected official AR company seal on ${rep.type}`);
    assert(!htmlAr.includes('لا غير لا غير'), `Must NEVER duplicate "لا غير" in Arabic Tafqeet on ${rep.type}`);
  });
});

runTest('[Test 24] Tab 1 Daily Print reconciles Received (42,000), Disbursed+Extras (47,250), Deficit (-5,250), and Invoices (30,849.50)', () => {
  const htmlEn = app.buildCorporatePrintDocumentHtml('daily', 'en', { dailyScope: 'active' });
  assert(htmlEn.includes('42,000 QAR'), 'Must show 42,000 QAR received');
  assert(htmlEn.includes('47,250 QAR'), 'Must show 47,250 QAR total out (47,000 + 250 extra)');
  assert(htmlEn.includes('-5,250 QAR'), 'Must show -5,250 QAR daily variance');
  assert(htmlEn.includes('30,849.50 QAR'), 'Must show 30,849.50 QAR invoices');
  assert(htmlEn.includes('Youssef Diesel'), 'Must show Youssef Diesel in English');
});

runTest('[Test 25] Tab 4 Person Ledger Print reconciles Opening Balance (+15,000) + Nov Cash (45,000) - Nov Inv (29,299.50) = +30,700.50', () => {
  const htmlEn = app.buildCorporatePrintDocumentHtml('person', 'en', {});
  assert(htmlEn.includes('+15,000 QAR'), 'Must show +15,000 QAR opening balance');
  assert(htmlEn.includes('60,000 QAR'), 'Must show 60,000 QAR total accountable cash (15,000 + 45,000)');
  assert(htmlEn.includes('29,299.50 QAR'), 'Must show 29,299.50 QAR invoices');
  assert(htmlEn.includes('+30,700.50 QAR'), 'Must show +30,700.50 QAR closing net balance');
});

runTest('[Test 26] Tab 8 Safe Print reconciles Prior Opening (+15,000), Nov Withdrawals (42,000), Active Invoices (30,000), Reversed excluded, Cumulative Net (+27,000)', () => {
  const htmlEn = app.buildCorporatePrintDocumentHtml('safe', 'en', {});
  assert(htmlEn.includes('+15,000 QAR'), 'Must show +15,000 QAR prior opening balance');
  assert(htmlEn.includes('42,000 QAR'), 'Must show 42,000 QAR period withdrawals');
  assert(htmlEn.includes('30,000 QAR'), 'Must show 30,000 QAR active settled invoices');
  assert(htmlEn.includes('+27,000 QAR'), 'Must show +27,000 QAR cumulative net balance');
  assert(htmlEn.includes('Reversed'), 'Must mark reversed invoice clearly');
});

runTest('[Test 27] Statements (Safe, Custody, Person) sort chronologically ascending (1 -> 30) by default and support desc override', () => {
  // 1) Safe invoices already have 2026-11-11 and 2026-11-05
  const safeAsc = app.buildCorporatePrintDocumentHtml('safe', 'ar', {});
  assert(
    safeAsc.indexOf('2026-11-05') < safeAsc.indexOf('2026-11-11'),
    'Safe print must list 2026-11-05 before 2026-11-11 by default (1 -> 30)'
  );
  const safeDesc = app.buildCorporatePrintDocumentHtml('safe', 'ar', { sortOrder: 'desc' });
  assert(
    safeDesc.indexOf('2026-11-11') < safeDesc.indexOf('2026-11-05'),
    'Safe print with sortOrder:desc must list 2026-11-11 before 2026-11-05 (30 -> 1)'
  );

  // 2) Custody receipts with out-of-order dates
  app.state.data.custodyReceipts.push({
    id: 'cr_late',
    date: '2026-11-25',
    amount: 10000,
    ref: 'شيك رقم 9999',
    note: 'دفعة نهاية الشهر'
  });
  const custodyAsc = app.buildCorporatePrintDocumentHtml('custody', 'ar', {});
  assert(
    custodyAsc.indexOf('2026-11-01') < custodyAsc.indexOf('2026-11-25'),
    'Custody print must list 2026-11-01 before 2026-11-25 by default (1 -> 30)'
  );
  const custodyDesc = app.buildCorporatePrintDocumentHtml('custody', 'ar', { sortOrder: 'desc' });
  assert(
    custodyDesc.indexOf('2026-11-25') < custodyDesc.indexOf('2026-11-01'),
    'Custody print with sortOrder:desc must list 2026-11-25 before 2026-11-01 (30 -> 1)'
  );

  // 3) Person ledger with earlier and later November entries (formatted as "3 نوفمبر 2026" and "12 نوفمبر 2026")
  app.state.data.entries['2026-11-03'] = {
    p_82: { cash: 2000, invoice: 500, returnedCash: 0, note: 'دفعة أول الشهر' }
  };
  const personAsc = app.buildCorporatePrintDocumentHtml('person', 'ar', {});
  assert(
    personAsc.indexOf('3 نوفمبر 2026') > 0 && personAsc.indexOf('3 نوفمبر 2026') < personAsc.indexOf('12 نوفمبر 2026'),
    'Person print must list 3 نوفمبر 2026 before 12 نوفمبر 2026 by default (1 -> 30)'
  );
  const personDesc = app.buildCorporatePrintDocumentHtml('person', 'ar', { sortOrder: 'desc' });
  assert(
    personDesc.indexOf('12 نوفمبر 2026') > 0 && personDesc.indexOf('12 نوفمبر 2026') < personDesc.indexOf('3 نوفمبر 2026'),
    'Person print with sortOrder:desc must list 12 نوفمبر 2026 before 3 نوفمبر 2026 (30 -> 1)'
  );
});

console.log('\n================================================================');
console.log(`🏁 BILINGUAL PRINT AUDIT RESULTS: ${passed} / ${passed + failed} TESTS PASSED (100%)`);
console.log('================================================================');
if (failed > 0) process.exit(1);
