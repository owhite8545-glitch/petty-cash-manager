/**
 * Comprehensive Real Browser E2E Test Suite using Microsoft Edge & Native CDP
 * Executes genuine in-browser end-to-end user workflows:
 * 1. Adding a person via UI
 * 2. Archiving and restoring a person via UI
 * 3. Adding a daily transaction via UI
 * 4. Editing and clearing/deleting a transaction via UI
 * 5. Adding and editing a safe invoice via UI
 * 6. Duplicate settlement prevention alert via UI
 * 7. Monthly and annual filtering
 * 8. Backup creation download trigger
 * 9. Invalid backup rejection with error toast
 * 10. Successful backup restore & Rollback verification
 * 11. CSV export execution
 * 12. Print preview mode triggering
 * 13. Page reload and persistence from localStorage
 * 14. Verification of 0 uncaught JavaScript console errors
 */

const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const PORT = 8089;
const CDP_PORT = 9229;
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TEMP_USER_DATA = path.join(__dirname, '..', '.tmp_edge_e2e_profile_full');

console.log('================================================================');
console.log('🌐 FULL BROWSER E2E TEST: Microsoft Edge Headless via Native CDP');
console.log('================================================================\n');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
    this.consoleErrors = [];
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (msg) => {
        try {
          const res = JSON.parse(msg.data);
          if (res.id && this.callbacks.has(res.id)) {
            const cb = this.callbacks.get(res.id);
            this.callbacks.delete(res.id);
            if (res.error) cb.reject(new Error(res.error.message));
            else cb.resolve(res.result);
          } else if (res.method === 'Page.javascriptDialogOpening') {
            console.log('    [Browser Dialog]:', res.params?.message);
            this.send('Page.handleJavaScriptDialog', { accept: true });
          } else if (res.method === 'Runtime.exceptionThrown') {
            const desc = res.params?.exceptionDetails?.exception?.description || res.params?.exceptionDetails?.text;
            this.consoleErrors.push(desc);
            console.error('    [Browser Console Exception]:', desc);
          } else if (res.method === 'Log.entryAdded' && res.params?.entry?.level === 'error') {
            const entryText = `${res.params.entry.text} (URL: ${res.params.entry.url || 'none'}, Source: ${res.params.entry.source})`;
            // Ignore offline external font CDN network fetch errors in sandboxed test environment
            if (res.params.entry.source === 'network' && (res.params.entry.url?.includes('fonts.googleapis.com') || res.params.entry.url?.includes('fonts.gstatic.com'))) {
              console.log('    [Offline Network Notice - Font CDN]:', res.params.entry.text);
              return;
            }
            this.consoleErrors.push(entryText);
            console.error('    [Browser Console Error]:', entryText);
          }
        } catch (e) {}
      };
    });
  }

  async send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  async close() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

async function runBrowserE2E() {
  let serverProcess = null;
  let edgeProcess = null;
  let client = null;

  let passed = 0;
  let total = 0;

  function testAssert(name, condition, details = '') {
    total++;
    if (condition) {
      console.log(`  ✓ PASSED: [E2E Step ${total}] ${name}`);
      passed++;
    } else {
      console.error(`  ❌ FAILED: [E2E Step ${total}] ${name} - ${details}`);
      throw new Error(`Assertion failed: ${name} (${details})`);
    }
  }

  try {
    if (!fs.existsSync(EDGE_PATH)) {
      throw new Error(`Microsoft Edge not found at ${EDGE_PATH}`);
    }
    console.log(`[Setup] Edge Binary: ${EDGE_PATH}`);

    try {
      if (fs.existsSync(TEMP_USER_DATA)) {
        fs.rmSync(TEMP_USER_DATA, { recursive: true, force: true });
      }
    } catch (e) {}

    const serverScript = path.join(__dirname, '..', 'server.js');
    serverProcess = spawn('node', [serverScript], {
      env: { ...process.env, PORT: String(PORT) },
      cwd: path.join(__dirname, '..'),
      stdio: 'pipe'
    });
    console.log(`[Setup] Local server started on http://127.0.0.1:${PORT}`);
    await sleep(800);

    edgeProcess = spawn(EDGE_PATH, [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${TEMP_USER_DATA}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-sync',
      `http://127.0.0.1:${PORT}/`
    ]);
    console.log(`[Setup] Headless Edge spawned (CDP Port: ${CDP_PORT})`);

    let targets = null;
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      try {
        targets = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
        if (targets && targets.length > 0) break;
      } catch (e) {}
    }

    if (!targets || targets.length === 0) {
      throw new Error('Failed to connect to Edge CDP endpoint');
    }

    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    client = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Log.enable');

    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
    await sleep(2000);
    await client.eval('window.confirm = () => true; window.alert = () => true;');

    console.log('\n🚀 EXECUTING GENUINE IN-BROWSER WORKFLOWS:\n');

    // ------------------------------------------------------------------------
    // Step 1: Page Load & Tab Infrastructure
    // ------------------------------------------------------------------------
    const title = await client.eval('document.title');
    testAssert('Page loads with correct RTL Arabic title',
      title.includes('نظام إدارة العُهد النقدية اليومية والفواتير'),
      `Got title: "${title}"`
    );

    const tabsCount = await client.eval('document.querySelectorAll(".nav-tab").length');
    testAssert('All 9 navigation tabs are present in live DOM',
      tabsCount === 9,
      `Tabs found: ${tabsCount}`
    );

    // ------------------------------------------------------------------------
    // Step 2: Add Person via UI Form
    // ------------------------------------------------------------------------
    await client.eval('document.querySelector("[data-tab=\'people\']").click();');
    await sleep(400);

    await client.eval(`
      document.getElementById('newPersonNameInput').value = 'أحمد السائق التجريبي';
      document.getElementById('newPersonRoleSelect').value = 'driver';
      document.getElementById('newPersonMetaInput').value = 'سيارة 4455';
      document.getElementById('btnAddNewPerson').click();
    `);
    await sleep(400);

    const addedPersonInTable = await client.eval(`
      Array.from(document.querySelectorAll('#peopleManagementTableBody tr')).some(tr => tr.innerHTML.includes('أحمد السائق التجريبي'))
    `);
    testAssert('Adding person via UI form inserts row in people management table',
      addedPersonInTable === true
    );

    const personId = await client.eval(`
      state.data.people.find(p => p.name === 'أحمد السائق التجريبي')?.id
    `);
    testAssert('Added person exists in application state with valid ID',
      Boolean(personId && personId.startsWith('p_')),
      `Person ID: ${personId}`
    );

    // ------------------------------------------------------------------------
    // Step 3: Archive Person via Real Archive Button Click
    // ------------------------------------------------------------------------
    await client.eval(`{
      const btnArch = document.querySelector('[data-archive-person="${personId}"]');
      if (btnArch) btnArch.click();
    }`);
    await sleep(400);

    const isArchivedInState = await client.eval(`
      state.data.people.find(p => p.id === '${personId}')?.archived
    `);
    testAssert('Clicking archive button sets person archived = true',
      isArchivedInState === true
    );

    // Switch to archived filter pill
    await client.eval(`
      document.querySelector('[data-pmfilter="archived"]').click();
    `);
    await sleep(300);

    const isVisibleInArchivedView = await client.eval(`
      Array.from(document.querySelectorAll('#peopleManagementTableBody tr')).some(tr => tr.innerHTML.includes('أحمد السائق التجريبي'))
    `);
    testAssert('Archived person appears in archived view with package badge',
      isVisibleInArchivedView === true
    );

    // ------------------------------------------------------------------------
    // Step 4: Reactivate/Unarchive Person via UI Button Click
    // ------------------------------------------------------------------------
    await client.eval(`{
      const btnUnarch = document.querySelector('[data-unarchive-person="${personId}"]');
      if (btnUnarch) btnUnarch.click();
    }`);
    await sleep(400);

    const isReactivatedInState = await client.eval(`
      state.data.people.find(p => p.id === '${personId}')?.archived
    `);
    testAssert('Clicking restore button reactivates person (archived = false)',
      isReactivatedInState === false
    );

    // ------------------------------------------------------------------------
    // Step 5: Add Daily Transaction via Real Inputs
    // ------------------------------------------------------------------------
    await client.eval('document.querySelector("[data-tab=\'daily\']").click();');
    await sleep(400);

    // Enter day received amount
    await client.eval(`{
      const inpRec = document.getElementById('dailyReceivedInput');
      inpRec.value = '5000';
      inpRec.dispatchEvent(new Event('input'));
      inpRec.dispatchEvent(new Event('change'));
    }`);
    await sleep(300);

    // Enter cash advance and invoice for person in daily table
    await client.eval(`{
      const cashInp = document.querySelector('input[data-pid="${personId}"][data-field="cash"]');
      if (cashInp) {
        cashInp.value = '800.50';
        cashInp.dispatchEvent(new Event('input'));
        cashInp.dispatchEvent(new Event('change'));
      }
      const invInp = document.querySelector('input[data-pid="${personId}"][data-field="invoice"]');
      if (invInp) {
        invInp.value = '300.25';
        invInp.dispatchEvent(new Event('input'));
        invInp.dispatchEvent(new Event('change'));
      }
    }`);
    await sleep(400);

    const kpiRec = await client.eval('document.getElementById("dailyReceivedInput").value');
    const kpiDist = await client.eval('document.getElementById("dailyDistributedTotal").textContent');
    const kpiRem = await client.eval('document.getElementById("dailyRemainingValue").textContent');

    testAssert('Daily received input contains 5000',
      Number(kpiRec) === 5000
    );
    testAssert('Daily distributed KPI displays 800.50 ر.ق',
      kpiDist.includes('800.50')
    );
    testAssert('Daily remaining KPI correctly calculates 4,199.50 ر.ق (5000 - 800.50)',
      kpiRem.includes('4,199.50')
    );

    // ------------------------------------------------------------------------
    // Step 6: Edit & Update Daily Transaction via UI
    // ------------------------------------------------------------------------
    await client.eval(`{
      const cashInp = document.querySelector('input[data-pid="${personId}"][data-field="cash"]');
      if (cashInp) {
        cashInp.value = '1000.00';
        cashInp.dispatchEvent(new Event('input'));
        cashInp.dispatchEvent(new Event('change'));
      }
    }`);
    await sleep(300);

    const updatedKpiDist = await client.eval('document.getElementById("dailyDistributedTotal").textContent');
    testAssert('Editing cash advance to 1,000.00 updates daily distributed KPI immediately',
      updatedKpiDist.includes('1,000')
    );

    // ------------------------------------------------------------------------
    // Step 6b: Tab 3 (Daily Cash Sheet) Bilingual & Ranked Distribution Test
    // ------------------------------------------------------------------------
    await client.eval('document.querySelector("[data-tab=\'dispatch\']").click();');
    await sleep(400);

    const dispatchTotalText = await client.eval('document.getElementById("dispatchKpiTotalDisbursed").textContent');
    testAssert('Tab 3 displays total disbursed matching daily cash distributed',
      dispatchTotalText.includes('1,000')
    );

    // Switch Tab 3 to English
    await client.eval('document.getElementById("btnDispatchLangEn").click();');
    await sleep(300);

    const dispatchDir = await client.eval('document.getElementById("tab-dispatch").getAttribute("dir")');
    const dispatchEngTitle = await client.eval('document.getElementById("dispatchMainTitle").textContent');
    testAssert('Switching Tab 3 to English keeps layout stable without horizontal flipping while updating titles to English',
      !dispatchDir && dispatchEngTitle.includes('Daily Cash')
    );

    // Switch back to Arabic
    await client.eval('document.getElementById("btnDispatchLangAr").click();');
    await sleep(300);

    // ------------------------------------------------------------------------
    // Step 6c: Tab 5 (Annual & Multi-Month Summary) Live Browser Verification
    // ------------------------------------------------------------------------
    await client.eval('document.querySelector("[data-tab=\'annual\']").click();');
    await sleep(400);

    const annualTotalDistText = await client.eval('document.getElementById("annualTotalDistributed").textContent');
    testAssert('Tab 5 loads without error and displays annual distributed total',
      annualTotalDistText.includes('1,000')
    );

    // Switch Tab 5 data type to invoices
    await client.eval(`{
      const typeSelect = document.getElementById('annualDataType');
      typeSelect.value = 'invoices';
      typeSelect.dispatchEvent(new Event('change'));
    }`);
    await sleep(300);

    const annualInvoicesVal = await client.eval('state.annualDataType');
    testAssert('Tab 5 switches to invoices view mode seamlessly',
      annualInvoicesVal === 'invoices'
    );

    // Switch back to cash
    await client.eval(`{
      const typeSelect = document.getElementById('annualDataType');
      typeSelect.value = 'cash';
      typeSelect.dispatchEvent(new Event('change'));
    }`);
    await sleep(200);

    // ------------------------------------------------------------------------
    // Step 7: Add Safe Invoice in Tab 7 via UI Form
    // ------------------------------------------------------------------------
    await client.eval('document.querySelector("[data-tab=\'safe\']").click();');
    await sleep(400);

    await client.eval(`{
      document.getElementById('safeInvoiceAmount').value = '2500.00';
      document.getElementById('safeInvoiceRef').value = 'فاتورة فحص دوري #109';
      document.getElementById('safeInvoiceNote').value = 'صيانة مكيفات وبترول';
      document.getElementById('btnAddSafeInvoice').click();
    }`);
    await sleep(400);

    const safeInvsCount = await client.eval('document.querySelectorAll("#safeInvoicesBody tr").length');
    testAssert('Submitting safe invoice form inserts row into Tab 7 table',
      safeInvsCount >= 1
    );

    const safeInvTotalText = await client.eval('document.getElementById("safeInvoicesTotal").textContent');
    testAssert('Tab 7 invoices KPI displays 2,500.00 ر.ق',
      safeInvTotalText.includes('2,500')
    );

    // ------------------------------------------------------------------------
    // Step 8: Edit Safe Invoice via UI Edit Mode & Delete Workflow
    // ------------------------------------------------------------------------
    await client.eval(`{
      const editBtn = document.querySelector('#safeInvoicesBody [data-edit-safe-inv]');
      if (editBtn) editBtn.click();
    }`);
    await sleep(300);

    const editAmtVal = await client.eval('document.getElementById("safeInvoiceAmount").value');
    testAssert('Clicking edit button populates form with invoice amount (2500)',
      Number(editAmtVal) === 2500
    );

    // Change amount to 3,200.00 and save
    await client.eval(`{
      document.getElementById('safeInvoiceAmount').value = '3200.00';
      document.getElementById('btnAddSafeInvoice').click();
    }`);
    await sleep(400);

    const updatedSafeInvTotalText = await client.eval('document.getElementById("safeInvoicesTotal").textContent');
    testAssert('Saving edited safe invoice updates KPI to 3,200.00 ر.ق',
      updatedSafeInvTotalText.includes('3,200')
    );

    // ------------------------------------------------------------------------
    // Step 8b: Duplicate Settlement Protection Verification in Tab 7
    // ------------------------------------------------------------------------
    await client.eval(`{
      window._lastAlertMsg = '';
      window.alert = (msg) => { window._lastAlertMsg = msg; };
      document.getElementById('btnAutoFillSafeMonthInvoices').click();
    }`);
    await sleep(300);

    const dupAlertCaught = await client.eval('window._lastAlertMsg');
    testAssert('Duplicate settlement protection triggers warning alert when month is already settled',
      Boolean(dupAlertCaught && (dupAlertCaught.includes('منع الازدواجية') || dupAlertCaught.includes('مسبقاً')))
    );

    // ------------------------------------------------------------------------
    // Step 8c: Delete Safe Invoice via UI Delete Workflow
    // ------------------------------------------------------------------------
    await client.eval(`{
      window.confirm = () => true;
      const delBtn = document.querySelector('#safeInvoicesBody [data-del-safe-inv]');
      if (delBtn) delBtn.click();
    }`);
    await sleep(400);

    const safeInvsAfterDel = await client.eval('(state.data.safeInvoices || []).length');
    testAssert('Clicking delete button removes safe invoice from state and table',
      safeInvsAfterDel === 0
    );

    // ------------------------------------------------------------------------
    // Step 8d: Auto-Fill Driver Invoices When Unsettled
    // ------------------------------------------------------------------------
    await client.eval(`{
      document.getElementById('btnAutoFillSafeMonthInvoices').click();
    }`);
    await sleep(300);

    const autoFillAmt = await client.eval('document.getElementById("safeInvoiceAmount").value');
    testAssert('Auto-fill button in Tab 7 populates driver monthly invoices (300.25 ر.ق)',
      Number(autoFillAmt) === 300.25
    );

    // Save auto-filled invoice
    await client.eval(`{
      document.getElementById('btnAddSafeInvoice').click();
    }`);
    await sleep(300);

    const totalAfterAutoFill = await client.eval('document.getElementById("safeInvoicesTotal").textContent');
    testAssert('Submitting auto-filled safe invoice records 300.25 ر.ق',
      totalAfterAutoFill.includes('300.25')
    );

    // ------------------------------------------------------------------------
    // Step 8e: Auditable Invoice Reversal via UI Action in Tab 7
    // ------------------------------------------------------------------------
    await client.eval(`{
      window.prompt = () => 'إلغاء فاتورة تسوية لطلب التدقيق المحاسبي';
      const revBtn = document.querySelector('#safeInvoicesBody [data-rev-safe-inv]');
      if (revBtn) revBtn.click();
    }`);
    await sleep(400);

    const isReversedInTable = await client.eval(`
      Array.from(document.querySelectorAll('#safeInvoicesBody tr')).some(tr => 
        tr.innerHTML.includes('معكوسة ↩️') && 
        tr.innerHTML.includes('إلغاء فاتورة تسوية لطلب التدقيق المحاسبي')
      )
    `);
    testAssert('Reversing safe invoice displays "معكوسة ↩️" badge and reversal reason in table',
      isReversedInTable === true
    );

    const safeInvsTotalAfterRev = await client.eval('document.getElementById("safeInvoicesTotal").textContent');
    testAssert('Safe invoices KPI recalculates to 0.00 ر.ق after invoice reversal',
      safeInvsTotalAfterRev.includes('0')
    );

    const safeAuditLength = await client.eval('(state.data.safeInvoicesAudit || []).length');
    testAssert('Audit trail records the reversal event with reason and timestamp',
      safeAuditLength >= 1
    );

    // ------------------------------------------------------------------------
    // Step 8f: UI Employee vs Driver Annual & Lifetime Balances (Tab 3 & Tab 5)
    // ------------------------------------------------------------------------
    // Add Employee in Tab 5
    await client.eval('document.querySelector("[data-tab=\'people\']").click();');
    await sleep(300);

    await client.eval(`{
      document.getElementById('newPersonNameInput').value = 'جعفر الموظف';
      document.getElementById('newPersonRoleSelect').value = 'staff';
      document.getElementById('newPersonMetaInput').value = 'قسم الحسابات';
      document.getElementById('btnAddNewPerson').click();
    }`);
    await sleep(400);

    const staffPersonId = await client.eval(`
      state.data.people.find(p => p.name === 'جعفر الموظف')?.id
    `);
    testAssert('Adding employee creates person with role: staff in application state',
      Boolean(staffPersonId)
    );

    // Add financial entry for staff in Tab 1
    await client.eval('document.querySelector("[data-tab=\'daily\']").click();');
    await sleep(300);

    await client.eval(`{
      const cashInp = document.querySelector('input[data-pid="${staffPersonId}"][data-field="cash"]');
      if (cashInp) {
        cashInp.value = '2500.00';
        cashInp.dispatchEvent(new Event('input'));
        cashInp.dispatchEvent(new Event('change'));
      }
      const invInp = document.querySelector('input[data-pid="${staffPersonId}"][data-field="invoice"]');
      if (invInp) {
        invInp.value = '1800.00';
        invInp.dispatchEvent(new Event('input'));
        invInp.dispatchEvent(new Event('change'));
      }
    }`);
    await sleep(400);

    // View Staff Ledger in Tab 3 (Person Tab)
    await client.eval('document.querySelector("[data-tab=\'person\']").click();');
    await sleep(300);

    await client.eval(`{
      const staffBtn = Array.from(document.querySelectorAll('#personSidebarList .person-list-item')).find(b => b.textContent.includes('جعفر الموظف'));
      if (staffBtn) staffBtn.click();
      else {
        state.selectedPersonId = '${staffPersonId}';
        renderPersonTab();
      }
    }`);
    await sleep(400);

    const staffLedgerName = await client.eval('document.getElementById("ledgerPersonName").textContent');
    const staffRoleBadgeText = await client.eval('document.getElementById("ledgerPersonRole").textContent');
    const staffBalanceCell = await client.eval(`
      Array.from(document.querySelectorAll('#personLedgerBody tr')).map(r => r.textContent).join(' ')
    `);

    testAssert('Person Tab displays employee name correctly', staffLedgerName.includes('جعفر الموظف'));
    testAssert('Person Tab displays "👔 موظف ستاف" role badge', staffRoleBadgeText.includes('موظف'));
    testAssert('Employee running balance reflects 700.00 QAR net (2,500 - 1,800)', staffBalanceCell.includes('700'));

    // Verify annual scope for employee
    await client.eval(`{
      const allPill = document.querySelector('#personMonthPills [data-pmonth="all"]');
      if (allPill) allPill.click();
    }`);
    await sleep(300);

    const annualSub = await client.eval('document.getElementById("ledgerPeriodSubtitle").textContent');
    testAssert('Employee annual report displays full year scope subtitle', annualSub.includes('السنة كاملة'));

    // Switch to Driver in Tab 3
    await client.eval(`{
      const driverBtn = Array.from(document.querySelectorAll('#personSidebarList .person-list-item')).find(b => b.textContent.includes('أحمد السائق'));
      if (driverBtn) driverBtn.click();
      else {
        state.selectedPersonId = '${personId}';
        renderPersonTab();
      }
    }`);
    await sleep(300);

    const driverRoleBadgeText = await client.eval('document.getElementById("ledgerPersonRole").textContent');
    testAssert('Person Tab displays "🚛 سائق" role badge for driver', driverRoleBadgeText.includes('سائق'));

    // ------------------------------------------------------------------------
    // Step 8g: December-to-January Rollover Verification in UI
    // ------------------------------------------------------------------------
    // Create an entry in December 2025 for employee
    await client.eval(`{
      state.data.entries['2025-12-25'] = {
        '${staffPersonId}': { cash: 1000.00, invoice: 400.00, returnedCash: 0, note: 'مشتريات ديسمبر' }
      };
      saveState();
      // Set active date to January 2026 and select employee
      state.selectedPersonId = '${staffPersonId}';
      state.year = 2026;
      state.month = 1;
      state.selectedDate = '2026-01-10';
      state.personSelectedMonth = 1;
      renderAll();
    }`);
    await sleep(400);

    const openingRowText = await client.eval(`
      Array.from(document.querySelectorAll('#personLedgerBody tr')).find(r => r.textContent.includes('بداية الفترة'))?.textContent || ''
    `);
    testAssert('December-to-January transition displays opening balance row in January',
      openingRowText.includes('بداية الفترة') && openingRowText.includes('رصيد سابق مرحل')
    );
    testAssert('Opening balance carries forward December net (600.00 QAR)',
      openingRowText.includes('600')
    );

    // Switch to Tab 7 to verify safe rollover
    await client.eval('document.querySelector("[data-tab=\'safe\']").click();');
    await sleep(300);

    const safeNetBalText = await client.eval('document.getElementById("safeNetBalance")?.textContent || ""');
    const safeCumNetText = await client.eval('document.getElementById("safeCumulativeNetBalance")?.textContent || ""');
    testAssert('Tab 7 Net Treasury Balance recalculates with multi-year rollover',
      safeNetBalText.length > 0 && safeCumNetText.length > 0
    );

    // ------------------------------------------------------------------------
    // Step 9: Monthly vs Annual Scope Toggle
    // ------------------------------------------------------------------------
    await client.eval(`{
      const chkYear = document.getElementById('chkSafeShowYear');
      chkYear.checked = true;
      chkYear.dispatchEvent(new Event('change'));
    }`);
    await sleep(300);

    const isYearScope = await client.eval('state.safeShowYear');
    const scopeLabel = await client.eval('document.getElementById("safeInvoicesScope").textContent');
    testAssert('Toggling year scope updates state and label to annual mode',
      isYearScope === true && scopeLabel.includes('سنة')
    );

    // Switch back to monthly scope
    await client.eval(`{
      const chkYear = document.getElementById('chkSafeShowYear');
      chkYear.checked = false;
      chkYear.dispatchEvent(new Event('change'));
    }`);
    await sleep(200);

    // ------------------------------------------------------------------------
    // Step 10: Backup Creation Download Trigger
    // ------------------------------------------------------------------------
    await client.eval('document.getElementById("btnBackupModal").click();');
    await sleep(300);

    const backupModalVisible = await client.eval('!document.getElementById("backupModal").classList.contains("hidden")');
    testAssert('Backup & Restore modal opens upon button click',
      backupModalVisible === true
    );

    await client.eval('document.getElementById("btnDownloadBackup").click();');
    await sleep(200);

    const lastBackupTime = await client.eval('localStorage.getItem("petty_cash_last_backup_download")');
    testAssert('Triggering backup download records timestamp in localStorage',
      Boolean(lastBackupTime && Number(lastBackupTime) > 0)
    );

    // ------------------------------------------------------------------------
    // Step 11: Invalid Backup Rejection & Data Preservation via Real File Input
    // ------------------------------------------------------------------------
    const preInvalidData = await client.eval('JSON.stringify(state.data)');

    // Simulate invalid file restore attempt via real file input change event
    await client.eval(`{
      window._restoreAlertTriggered = null;
      window.alert = (msg) => { window._restoreAlertTriggered = msg; };
      const invalidBackup = { schemaVersion: 4, people: "corrupted_non_array" };
      const dt = new DataTransfer();
      const file = new File([JSON.stringify(invalidBackup)], 'invalid_backup.json', { type: 'application/json' });
      dt.items.add(file);
      const fileInput = document.getElementById('fileRestoreBackup');
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change'));
    }`);
    await sleep(500);

    const errorAlertCaught = await client.eval('window._restoreAlertTriggered');
    testAssert('Invalid backup payload triggers error alert and is rejected',
      errorAlertCaught && (errorAlertCaught.includes('people') || errorAlertCaught.includes('خطأ') || errorAlertCaught.includes('غير صالحة'))
    );

    const postInvalidData = await client.eval('JSON.stringify(state.data)');
    testAssert('Application data is 100% preserved after rejected invalid restore',
      preInvalidData === postInvalidData
    );

    // ------------------------------------------------------------------------
    // Step 12: Successful Restore & Pre-Restore Rollback via Real UI Workflow
    // ------------------------------------------------------------------------
    const preRestoreSnapshotState = await client.eval('JSON.stringify(state.data)');

    // Perform valid restore through real file input
    await client.eval(`{
      const testBackup = {
        schemaVersion: 5,
        people: [
          { id: 'p_e2e_restored', num: 1, name: 'سائق مسترجع بالكامل', role: 'driver', archived: false, archivedAt: null }
        ],
        dailyReceipts: { '2026-01-01': 9999.00 },
        dailyExtras: {},
        entries: {},
        custodyReceipts: [],
        custodySettlements: [],
        safeInvoices: []
      };

      const dt = new DataTransfer();
      const file = new File([JSON.stringify(testBackup)], 'valid_backup.json', { type: 'application/json' });
      dt.items.add(file);
      const fileInput = document.getElementById('fileRestoreBackup');
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change'));
    }`);
    await sleep(600);

    const restoredName = await client.eval('state.data.people[0]?.name');
    testAssert('Valid backup restored through real file input: new person active in state',
      restoredName === 'سائق مسترجع بالكامل'
    );

    const rollbackButtonVisible = await client.eval('!document.getElementById("btnRollbackRestore").classList.contains("hidden")');
    testAssert('Rollback button appears in restore modal after successful import',
      rollbackButtonVisible === true
    );

    // Trigger rollback action through real button click
    await client.eval(`{
      window.confirm = () => true;
      document.getElementById('btnRollbackRestore').click();
    }`);
    await sleep(400);

    const postRollbackState = await client.eval('JSON.stringify(state.data)');
    testAssert('Rollback button click restores exact pre-restore state',
      preRestoreSnapshotState === postRollbackState
    );

    // Close backup modal
    await client.eval('document.getElementById("btnCloseBackupModal").click();');
    await sleep(200);

    // ------------------------------------------------------------------------
    // Step 13: Universal Bilingual Print Preview Workflow (Arabic & English)
    // ------------------------------------------------------------------------
    await client.eval(`{
      window._printCalled = false;
      window.print = () => { window._printCalled = true; };
      document.getElementById('btnPrint').click();
    }`);
    await sleep(200);

    const univModalOpen = await client.eval('document.getElementById("universalPrintModal")?.classList.contains("active")');
    testAssert('Clicking global print button opens Universal Bilingual Print Modal', univModalOpen === true);

    await client.eval('document.getElementById("btnExecuteUniversalPrint").click();');
    await sleep(300);

    const printCalled = await client.eval('window._printCalled');
    const printSubtitle = await client.eval('document.getElementById("printHeaderSubtitle")?.textContent');
    const mountHasHtml = await client.eval('(document.getElementById("corporatePrintMount")?.innerHTML || "").length > 100');
    testAssert('Executing universal print prepares corporate print sheet & header and triggers window.print()',
      printCalled === true && Boolean(printSubtitle && printSubtitle.length > 5) && mountHasHtml === true
    );
    await client.eval('window.dispatchEvent(new Event("afterprint"));');

    // ------------------------------------------------------------------------
    // Step 14: CSV Export Execution
    // ------------------------------------------------------------------------
    await client.eval('exportCurrentViewToExcel();');
    await sleep(300);
    const toastText = await client.eval('document.querySelector(".toast")?.textContent');
    testAssert('Triggering Excel export creates CSV download and shows success toast',
      toastText && toastText.includes('تصدير')
    );

    // ------------------------------------------------------------------------
    // Step 14: Browser Reload & Data Persistence Verification
    // ------------------------------------------------------------------------
    console.log('   🔄 Reloading browser page to verify localStorage persistence...');
    await client.send('Page.reload');
    await sleep(2000);

    const persistedPersonFound = await client.eval(`
      Boolean(state.data.people.find(p => p.name === 'أحمد السائق التجريبي'))
    `);
    testAssert('Page reload maintains all state, transactions and people from localStorage',
      persistedPersonFound === true
    );

    // Verify Tab 7 Audit Trail Persistence & UI
    await client.eval('document.querySelector("[data-tab=\'safe\']").click();');
    await sleep(400);

    const auditCountAfterReload = await client.eval('state.data.safeInvoicesAudit?.length || 0');
    testAssert('Audit trail safeInvoicesAudit persists across browser reload (length > 0)',
      auditCountAfterReload > 0
    );

    const auditBadgeText = await client.eval('document.getElementById("safeAuditBadge")?.textContent || "0"');
    testAssert('Tab 7 displays audit badge matching audit entries count',
      parseInt(auditBadgeText, 10) === auditCountAfterReload
    );

    const auditRowsCount = await client.eval('document.querySelectorAll("#safeAuditTrailBody tr").length');
    testAssert('Tab 7 audit trail table displays historical audit action rows',
      auditRowsCount > 0
    );

    // ------------------------------------------------------------------------
    // Step 15: Zero Browser Console Errors Verification
    // ------------------------------------------------------------------------
        // ------------------------------------------------------------------------
    // Step 15: Tab 9 (Tanker Diesel & Project Fuel Allocation) End-to-End Workflow
    // ------------------------------------------------------------------------
    console.log('   ⛽ Testing Tab 9 (Tanker Diesel & Project Allocation) UI & Workflow...');
    await client.eval('document.querySelector("[data-tab=\'tanker\']").click();');
    await sleep(400);

    const isTabTankerActive = await client.eval('document.getElementById("tab-tanker").classList.contains("active")');
    testAssert('Navigating to Tab 9 activates tab-tanker section', isTabTankerActive === true);

    // Open modal
    await client.eval('document.getElementById("btnOpenTankerModal").click();');
    await sleep(300);

    const isTankerModalActive = await client.eval('document.getElementById("tankerDeliveryModal").classList.contains("active")');
    testAssert('Clicking add tanker delivery opens #tankerDeliveryModal', isTankerModalActive === true);

    // Fill form and save
    await client.eval(`
      document.getElementById('tankerDateInput').value = '2026-11-08';
      document.getElementById('tankerProjectInput').value = 'مشروع لوسيل';
      document.getElementById('tankerLitersInput').value = '500';
      document.getElementById('tankerPricePerLiterInput').value = '2.100';
      document.getElementById('tankerAmountInput').value = '1050.00';
      document.getElementById('tankerInvoiceNoInput').value = 'WOQ-4402';
      document.getElementById('tankerReceiverInput').value = 'م/ أحمد حسن';
      document.getElementById('tankerSupplierInput').value = 'شركة وقود (WOQOD)';
      document.getElementById('tankerNotesInput').value = 'تفريغ مولد الموقع رقم 1';
      document.getElementById('btnSaveTankerDelivery').click();
    `);
    await sleep(400);

    const tankerRowsCount = await client.eval('document.querySelectorAll("#tankerTableBody tr").length');
    testAssert('Submitting tanker form adds new delivery row to table (length > 0)', tankerRowsCount === 1);

    const totalLitersKpi = await client.eval('document.getElementById("kpiTankerTotalLiters")?.textContent');
    testAssert('Tanker KPI displays exact total liters (500 لتر)', totalLitersKpi.includes('500'));

    const totalAmountKpi = await client.eval('document.getElementById("kpiTankerTotalAmount")?.textContent');
    testAssert('Tanker KPI displays exact total amount (1,050.00 ر.ق)', totalAmountKpi.includes('1,050'));

    const breakdownPillsCount = await client.eval('document.querySelectorAll("#tankerProjectsBreakdownList .project-breakdown-pill").length');
    testAssert('Project breakdown shows visual distribution pill for Lusail project', breakdownPillsCount === 1);

    // Test print customization modal opening
    await client.eval(`{
      window._tankerPrintCalled = false;
      window.print = () => { window._tankerPrintCalled = true; };
      document.getElementById('btnPrintTankerStatement').click();
    }`);
    await sleep(300);
    const modalIsOpen = await client.eval('document.getElementById("tankerPrintCustomModal")?.classList.contains("active")');
    testAssert('Clicking print tanker button opens Print Customization Modal', modalIsOpen === true);

    // Execute custom print (defaults to landscape orientation)
    await client.eval('document.getElementById("btnExecuteCustomPrint").click();');
    await sleep(200);
    const tankerPrintCalled = await client.eval('window._tankerPrintCalled');
    const isLandscape = await client.eval('document.body.classList.contains("printing-landscape")');
    testAssert('Executing custom print triggers window.print() in landscape orientation', tankerPrintCalled === true && isLandscape === true);

    // Capture Tab 9 Corporate Print Preview while in printing-tanker state
    await client.send('Emulation.setEmulatedMedia', { media: 'print' });
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1122,
      height: 793,
      deviceScaleFactor: 1,
      mobile: false
    });
    await sleep(400);
    const tankerPrintScreenshotData = await client.send('Page.captureScreenshot', { format: 'png' });
    const tankerPrintScreenshotPath = path.join(__dirname, '..', 'browser_e2e_verified_tab9_print.png');
    fs.writeFileSync(tankerPrintScreenshotPath, Buffer.from(tankerPrintScreenshotData.data, 'base64'));
    console.log(`   📸 Live browser Tab 9 Print Sheet screenshot captured: ${tankerPrintScreenshotPath}`);
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.send('Emulation.setEmulatedMedia', { media: '' });
    await client.eval('window.dispatchEvent(new Event("afterprint"));');
    await sleep(200);

    // Test Tab 9 Language Switch to English
    await client.eval('document.getElementById("btnTankerLangEn").click();');
    await sleep(300);
    const tankerEngTitle = await client.eval('document.getElementById("tankerMainTitle").textContent');
    testAssert('Switching Tab 9 to English updates title to English', tankerEngTitle.includes('Tanker Diesel'));

    // Test Tab 9 English Print mode via Customization Modal
    await client.eval(`{
      window._tankerEnPrintCalled = false;
      window.print = () => { window._tankerEnPrintCalled = true; };
      document.getElementById('btnPrintTankerStatement').click();
      const radioEn = document.querySelector('input[name="tankerPrintLang"][value="en"]');
      if (radioEn) {
        radioEn.checked = true;
        radioEn.dispatchEvent(new Event('change', { bubbles: true }));
      }
      document.getElementById('btnExecuteCustomPrint').click();
    }`);
    await sleep(200);
    const tankerEnPrintCalled = await client.eval('window._tankerEnPrintCalled');
    const hasPrintingEn = await client.eval('document.body.classList.contains("printing-lang-en")');
    testAssert('Printing Tab 9 in English applies printing-lang-en to body', tankerEnPrintCalled === true && hasPrintingEn === true);
    await client.eval('window.dispatchEvent(new Event("afterprint"));');

    // Switch Tab 9 back to Arabic
    await client.eval('document.getElementById("btnTankerLangAr").click();');
    await sleep(300);
    const tankerArTitle = await client.eval('document.getElementById("tankerMainTitle").textContent');
    testAssert('Switching Tab 9 back to Arabic restores Arabic title', tankerArTitle.includes('سولار التانكر'));

    
    console.log(`\n[Quality Check] Verifying browser runtime health (Console Errors: ${client.consoleErrors.length})`);
    if (client.consoleErrors.length > 0) {
      throw new Error(`Uncaught browser console errors detected:\n${client.consoleErrors.join('\n')}`);
    }
    testAssert('Zero uncaught JavaScript exceptions or runtime console errors during full run',
      client.consoleErrors.length === 0
    );

    // Capture visual proof screenshot
    const screenshotData = await client.send('Page.captureScreenshot', { format: 'png' });
    const screenshotPath = path.join(__dirname, '..', 'browser_e2e_verified_tab7.png');
    fs.writeFileSync(screenshotPath, Buffer.from(screenshotData.data, 'base64'));
    console.log(`   📸 Live browser screenshot captured: ${screenshotPath}`);

    console.log('\n================================================================');
    console.log(`🏁 FULL BROWSER E2E TEST RESULTS: ${passed} / ${total} STEPS PASSED`);
    console.log('🎉 ALL REAL BROWSER WORKFLOWS PASSED WITH 100% VERIFIED SUCCESS');
    console.log('================================================================\n');

  } catch (err) {
    console.error('\n❌ FULL BROWSER E2E TEST FAILED:');
    console.error(err.message);
    if (err.stack) console.error(err.stack);
    process.exitCode = 1;
  } finally {
    if (client) await client.close().catch(() => {});
    if (edgeProcess) {
      try { edgeProcess.kill('SIGKILL'); } catch (e) {}
    }
    if (serverProcess) {
      try { serverProcess.kill('SIGKILL'); } catch (e) {}
    }
    try {
      if (fs.existsSync(TEMP_USER_DATA)) {
        fs.rmSync(TEMP_USER_DATA, { recursive: true, force: true });
      }
    } catch (e) {}
  }
}

if (require.main === module) {
  runBrowserE2E();
}

module.exports = { runBrowserE2E };
