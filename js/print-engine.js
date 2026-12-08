// ============================================================================
// js/print-engine.js
// Universal Corporate Bilingual Print Engine (Arabic RTL & English LTR)
// ============================================================================

function createPrintEngine(ctx) {
  const {
    state,
    getCustodyReceiptsForYear,
    getCustodySettlementsForYear,
    getDayTotals,
    getPersonBalanceBeforeDate,
    getPersonEntry,
    getPersonMonthTotals,
    getPersonYearTotals,
    getReplenishmentComputedData,
    getReportablePeople,
    getSafeTabFinancials,
    getVoucherComputedData,
    hasPersonAnyEntryInYear,
    openTankerPrintModal,
    renderDispatchTab,
    renderVoucherModalContent
  } = ctx;

// ============================================================================
// UNIVERSAL BILINGUAL CORPORATE PRINT ENGINE (ARABIC RTL & ENGLISH LTR)
// Covers All Tabs (1..8) + Individual Voucher Modal + Replenishment Modal
// (Tab 9 Tanker uses its dedicated custom print modal & engine)
// ============================================================================

function getTabReportMeta(tabId, isEn = false) {
  const { y, m, d } = parseDateParts(state.selectedDate);
  const dateDisplay = isEn
    ? `${getEnglishDayName(y, m, d)}, ${d} ${ENGLISH_MONTHS[m]} ${y}`
    : `${getArabicDayName(y, m, d)} ${d} ${ARABIC_MONTHS[m]} ${y}`;
  const monthDisplay = isEn
    ? `${ENGLISH_MONTHS[state.month]} ${state.year}`
    : `شهر ${ARABIC_MONTHS[state.month]} ${state.year}`;

  switch (tabId) {
    case 'daily':
      return {
        badgeAr: `1. كشف التسجيل والتوزيع اليومي — ${getArabicDayName(y, m, d)} ${d} ${ARABIC_MONTHS[m]} ${y}`,
        title: isEn ? 'DAILY PETTY CASH DISTRIBUTION & INVOICES STATEMENT' : 'كشف التسجيل والتوزيع اليومي للعهدة النقدية والفواتير',
        subtitle: isEn ? `Daily Cash & Invoices Register — ${dateDisplay}` : `كشف التسجيل والتوزيع اليومي — ${dateDisplay}`,
        voucherNo: `DLY-${state.selectedDate.replace(/-/g, '')}-001`,
        periodText: dateDisplay,
        defaultOrientation: 'portrait'
      };
    case 'monthly':
      return {
        badgeAr: `2. الكشف الشهري المجمع — شهر ${ARABIC_MONTHS[state.month]} ${state.year}`,
        title: isEn ? `MONTHLY CONSOLIDATED PETTY CASH MATRIX — ${ENGLISH_MONTHS[state.month].toUpperCase()} ${state.year}` : `الكشف الشهري المجمع للعهدة والفواتير — ${ARABIC_MONTHS[state.month]} ${state.year}`,
        subtitle: isEn ? `Monthly Consolidated Statement — ${monthDisplay}` : `كشف الشهر الشامل — ${ARABIC_MONTHS[state.month]} ${state.year}`,
        voucherNo: `MTH-${state.year}${String(state.month).padStart(2, '0')}-001`,
        periodText: monthDisplay,
        defaultOrientation: 'landscape'
      };
    case 'dispatch':
      return {
        badgeAr: `3. كشف الصرف اليومي — ${getArabicDayName(y, m, d)} ${d} ${ARABIC_MONTHS[m]} ${y}`,
        title: isEn ? 'DAILY PETTY CASH DISBURSEMENT STATEMENT' : 'كشف الصرف اليومي للعهدة النقدية (DAILY DISBURSEMENT SHEET)',
        subtitle: isEn ? `Daily Cash Distribution Sheet — ${dateDisplay}` : `كشف وسند الصرف اليومي - عهدة النقدية (QAR) — ${dateDisplay}`,
        voucherNo: `DCD-${state.selectedDate.replace(/-/g, '')}-001`,
        periodText: dateDisplay,
        defaultOrientation: 'portrait'
      };
    case 'person': {
      const person = state.data.people.find(p => p.id === state.selectedPersonId) || state.data.people[0];
      const pName = person ? getPersonPrintDisplayName(person, isEn) : (isEn ? 'Individual Account' : 'حساب فردي');
      const pNum = person ? String(person.num).padStart(3, '0') : '000';
      return {
        badgeAr: person ? `4. كشف حساب شخصي: ${getPersonDisplayName(person)} (#${person.num})` : '4. كشف حساب شخصي',
        title: isEn ? `INDIVIDUAL PETTY CASH ACCOUNT LEDGER — ${pName.toUpperCase()} (#${person ? person.num : '-'})` : `كشف حساب وعهدة شخصي تفصيلي — ${pName} (#${person ? person.num : '-'})`,
        subtitle: isEn ? `Account Statement: ${pName} (#${person ? person.num : '-'})` : `كشف حساب وعهدة: ${pName} (#${person ? person.num : '-'})`,
        voucherNo: `PRS-${state.year}${String(state.month).padStart(2, '0')}-${pNum}`,
        periodText: monthDisplay,
        defaultOrientation: 'portrait'
      };
    }
    case 'annual': {
      const fromM = Math.min(state.annualFromMonth || 1, state.annualToMonth || 12);
      const toM = Math.max(state.annualFromMonth || 1, state.annualToMonth || 12);
      const rangeStr = isEn
        ? `${ENGLISH_MONTHS[fromM]} to ${ENGLISH_MONTHS[toM]} ${state.year}`
        : `من ${ARABIC_MONTHS[fromM]} إلى ${ARABIC_MONTHS[toM]} ${state.year}`;
      return {
        badgeAr: `5. كشف الشهور والتقرير السنوي — سنة ${state.year} (${ARABIC_MONTHS[fromM]} - ${ARABIC_MONTHS[toM]})`,
        title: isEn ? `ANNUAL & MULTI-MONTH PETTY CASH STATEMENT — ${state.year}` : `التقرير السنوي وتجميع حركة الشهور — سنة ${state.year}`,
        subtitle: isEn ? `Annual Consolidated Statement — ${rangeStr}` : `التقرير السنوي وتجميع الشهور — ${rangeStr}`,
        voucherNo: `ANN-${state.year}-001`,
        periodText: rangeStr,
        defaultOrientation: 'landscape'
      };
    }
    case 'insights':
      return {
        badgeAr: `5. لوحة التحليلات والرسوم البيانية — سنة ${state.year}`,
        title: isEn ? `EXECUTIVE FINANCIAL ANALYTICS & CHARTS — ${state.year}` : `تقرير التحليلات المالية والرسوم البيانية — سنة ${state.year}`,
        subtitle: isEn ? `Executive Financial Analytics — ${state.year}` : `التحليلات المالية والرسوم البيانية — سنة ${state.year}`,
        voucherNo: `ANL-${state.year}-001`,
        periodText: isEn ? `Full Fiscal Year ${state.year}` : `السنة المالية الكاملة ${state.year}`,
        defaultOrientation: 'landscape'
      };
    case 'people':
      return {
        badgeAr: `6. دليل السائقين والموظفين وموقف العُهد — سنة ${state.year}`,
        title: isEn ? `REGISTERED DRIVERS & STAFF CUSTODY DIRECTORY — ${state.year}` : `دليل السائقين والموظفين المسجلين وموقف العُهد — ${state.year}`,
        subtitle: isEn ? `Registered Drivers & Staff Directory — ${state.year}` : `قائمة السائقين والستاف المسجلين — ${state.year}`,
        voucherNo: `DIR-${state.year}-001`,
        periodText: isEn ? `Fiscal Year ${state.year}` : `السنة المالية ${state.year}`,
        defaultOrientation: 'portrait'
      };
    case 'custody':
      return {
        badgeAr: `7. سجل عهدة الشركة الكبيرة ومطابقة الخزنة — سنة ${state.year}`,
        title: isEn ? `COMPANY PETTY CASH CUSTODY FUND & SAFE RECONCILIATION — ${state.year}` : `سجل عهدة الشركة الكبيرة وتسوية كشوف الفواتير — سنة ${state.year}`,
        subtitle: isEn ? `Company Custody & Safe Reconciliation — Year ${state.year}` : `سجل عهدة الشركة ومطابقة الخزنة — سنة ${state.year}`,
        voucherNo: `CST-${state.year}-001`,
        periodText: isEn ? `Fiscal Year ${state.year} (${ENGLISH_MONTHS[state.month]})` : `سنة ${state.year} (شهر ${ARABIC_MONTHS[state.month]})`,
        defaultOrientation: 'portrait'
      };
    case 'safe': {
      const isYear = !!state.safeShowYear;
      const targetM = state.safeMonth || state.month;
      const scopeTxt = isYear
        ? (isEn ? `Full Year ${state.year}` : `سنة ${state.year} كاملة`)
        : (isEn ? `${ENGLISH_MONTHS[targetM]} ${state.year}` : `شهر ${ARABIC_MONTHS[targetM]} ${state.year}`);
      return {
        badgeAr: `8. كشف حساب معاملاتي مع الخزنة — ${isYear ? `سنة ${state.year}` : `شهر ${ARABIC_MONTHS[targetM]} ${state.year}`}`,
        title: isEn ? `TREASURY WITHDRAWALS & INVOICE SETTLEMENTS STATEMENT` : `كشف حساب معاملاتي مع الخزنة (السحوبات وتسليم الفواتير)`,
        subtitle: isEn ? `Treasury Transactions Statement — ${scopeTxt}` : `كشف حساب معاملاتي مع الخزنة — ${scopeTxt}`,
        voucherNo: isYear ? `SAF-${state.year}YR-001` : `SAF-${state.year}${String(targetM).padStart(2, '0')}-001`,
        periodText: scopeTxt,
        defaultOrientation: 'portrait'
      };
    }
    default:
      return {
        badgeAr: 'تقرير العهدة النقدية',
        title: isEn ? 'PETTY CASH FINANCIAL STATEMENT' : 'بيان مالي للعهدة النقدية',
        subtitle: dateDisplay,
        voucherNo: `FIN-${state.year}-001`,
        periodText: dateDisplay,
        defaultOrientation: 'portrait'
      };
  }
}

function buildCorporateHeaderHtml(cfg) {
  const isEn = !!cfg.isEn;
  const compName = isEn
    ? 'HELIOPOLIS ELECTRICITY, TRADING & CONTRACTING CO. LLC.'
    : 'شركة هليوبولس للكهرباء و التجارة و المقاولات ذ.م.م.';
  const deptName = cfg.deptName || (isEn
    ? 'Corporate Treasury & Petty Cash Accounting Department'
    : 'قسم الخزينة والعُهد النقدية والبيتي كاش — Corporate Treasury & Petty Cash Dept.');
  const legalMeta = isEn
    ? 'Official Website: heliopoliselectric.ae | Abu Dhabi: +971 2 641 2641 | Doha: +974 4463 4054'
    : 'الموقع الرسمي: heliopoliselectric.ae | هاتف أبوظبي: 26412641 (971+) | الدوحة: 44634054 (974+)';

  const kpisHtml = (Array.isArray(cfg.kpis) && cfg.kpis.length > 0)
    ? `
      <div class="dispatch-reconciliation-strip">
        ${cfg.kpis.map(k => `
          <div class="dispatch-recon-cell">
            <span class="dispatch-recon-label">${escapeHtml(k.label)}</span>
            <strong class="dispatch-recon-value ${k.colorClass || ''}">${escapeHtml(k.value)}</strong>
          </div>
        `).join('')}
      </div>
    `
    : '';

  return `
    <div class="dispatch-corporate-header">
      <div class="dispatch-corp-letterhead">
        <div class="dispatch-corp-identity">
          <div class="dispatch-corp-logo-group">
            <img src="assets/heliopolis-logo-transparent.png" alt="HELIOPOLIS ELECTRICITY, TRADING & CONTRACTING CO. LLC." class="dispatch-corp-logo-img" />
            <div>
              <h2 class="dispatch-corp-legal-name">${escapeHtml(compName)}</h2>
              <div class="dispatch-corp-division">${escapeHtml(deptName)}</div>
              <div class="dispatch-corp-legal-meta">${escapeHtml(legalMeta)}</div>
            </div>
          </div>
          <div class="dispatch-voucher-badge">
            <h3 class="dispatch-voucher-title">${escapeHtml(cfg.docTitle || '')}</h3>
          </div>
        </div>
        <div class="dispatch-corp-meta-wrap">
          <table class="dispatch-corp-meta-box">
            <tr>
              <td><strong>${isEn ? 'Ref No:' : 'رقم السند:'}</strong></td>
              <td style="font-family: monospace; font-weight: 800;">${escapeHtml(cfg.voucherNo || '-')}</td>
            </tr>
            <tr>
              <td><strong>${isEn ? 'Period / Date:' : 'الفترة / التاريخ:'}</strong></td>
              <td style="font-weight: 700;">${escapeHtml(cfg.periodText || '-')}</td>
            </tr>
            <tr>
              <td><strong>${isEn ? 'Currency:' : 'العملة:'}</strong></td>
              <td>${isEn ? 'Qatari Riyal (QAR)' : 'ريال قطري (QAR)'}</td>
            </tr>
            <tr>
              <td><strong>${isEn ? 'Copy:' : 'النسخة:'}</strong></td>
              <td>${escapeHtml(cfg.copyDest || (isEn ? 'Original - Accounts Dept.' : 'الأصل - قسم الحسابات'))}</td>
            </tr>
          </table>
        </div>
      </div>
      ${kpisHtml}
    </div>
  `;
}

function buildCorporateFooterHtml(cfg) {
  const isEn = !!cfg.isEn;
  const hasTafqeet = cfg.tafqeetAmount !== null && cfg.tafqeetAmount !== undefined;
  const tafqeetWords = hasTafqeet
    ? (isEn ? moneyToEnglishWords(cfg.tafqeetAmount) : moneyToArabicWords(cfg.tafqeetAmount))
    : '';
  const tafqeetLbl = cfg.tafqeetLabel || (isEn ? 'Total Amount in Words:' : 'إجمالي المبلغ كتابة بالحروف:');

  const sig1 = cfg.sig1 || (isEn ? 'Prepared By (Cash Custodian)' : 'إعداد / مسؤول العهدة والصندوق');
  const sig2 = cfg.sig2 || (isEn ? 'Audited By (Internal Accountant)' : 'تدقيق ومراجعة / المحاسب');
  const sig3 = cfg.sig3 || (isEn ? 'Approved By (Financial Manager)' : 'اعتماد / المدير المالي');
  const sigSub = isEn ? 'Name, Signature & Date' : 'الاسم، التوقيع والتاريخ';
  const sealTitle = isEn ? 'HELIOPOLIS ELECTRICITY' : 'شركة هليوبولس للكهرباء و التجارة و المقاولات ذ.م.م.';
  const sealSub = isEn ? 'OFFICIAL COMPANY SEAL' : 'خاتم الاعتماد الرسمي';

  return `
    ${hasTafqeet ? `
      <div class="dispatch-tafqeet-strip">
        <span class="dispatch-tafqeet-lbl">${escapeHtml(tafqeetLbl)}</span>
        <span class="dispatch-tafqeet-val">${escapeHtml(tafqeetWords)}</span>
      </div>
    ` : ''}
    <div class="dispatch-corporate-signoff">
      <div class="dispatch-signoff-grid">
        <div class="dispatch-sign-box">
          <div class="dispatch-sign-title">${escapeHtml(sig1)}</div>
          <div>
            <div class="dispatch-sign-line"></div>
            <div class="dispatch-sign-sub">${escapeHtml(sigSub)}</div>
          </div>
        </div>
        <div class="dispatch-sign-box">
          <div class="dispatch-sign-title">${escapeHtml(sig2)}</div>
          <div>
            <div class="dispatch-sign-line"></div>
            <div class="dispatch-sign-sub">${escapeHtml(sigSub)}</div>
          </div>
        </div>
        <div class="dispatch-sign-box">
          <div class="dispatch-sign-title">${escapeHtml(sig3)}</div>
          <div>
            <div class="dispatch-sign-line"></div>
            <div class="dispatch-sign-sub">${escapeHtml(sigSub)}</div>
          </div>
        </div>
        <div class="dispatch-seal-box">
          <div style="font-size: 6.5pt; line-height: 1.25; text-align: center; margin-bottom: 6px;">${escapeHtml(sealTitle)}</div>
          <div style="border-top: 1px dashed #94a3b8; width: 85%; padding-top: 4px; text-align: center;">${escapeHtml(sealSub)}</div>
        </div>
      </div>
    </div>
  `;
}

function formatSettlementStatusForPrint(cash, invoice, returnedCash, isEn) {
  const curr = isEn ? 'QAR' : 'ر.ق';
  const lrm = isEn ? '' : '\u200E';
  const totalOutC = toCents(invoice) + toCents(returnedCash || 0);
  const cashC = toCents(cash);
  const diffC = cashC - totalOutC;
  const diff = fromCents(diffC);

  if (cashC === 0 && totalOutC === 0) {
    return { text: isEn ? 'No Activity' : 'لا توجد حركة', cls: 'corp-text-muted' };
  }
  if (diffC === 0) {
    return { text: isEn ? 'Settled ✓' : 'خالص ومصفى ✓', cls: 'corp-text-green' };
  }
  if (diffC > 0) {
    return {
      text: isEn ? `Owes: +${formatNumber(diff)} ${curr}` : `بذمته: ${lrm}+${formatNumber(diff)} ${curr}`,
      cls: 'corp-text-amber'
    };
  }
  return {
    text: isEn ? `Credit: -${formatNumber(Math.abs(diff))} ${curr}` : `له فرق: ${lrm}-${formatNumber(Math.abs(diff))} ${curr}`,
    cls: 'corp-text-blue'
  };
}

function buildCorporatePrintDocumentHtml(reportType, lang = 'ar', options = {}) {
  const isEn = lang === 'en';
  const dir = isEn ? 'ltr' : 'rtl';
  const curr = isEn ? 'QAR' : 'ر.ق';
  const numAlign = 'right';
  const txtAlign = isEn ? 'left' : 'right';
  const meta = getTabReportMeta(reportType, isEn);

  // --------------------------------------------------------------------------
  // 1. TAB 1: DAILY DISTRIBUTION & INVOICES STATEMENT
  // --------------------------------------------------------------------------
  if (reportType === 'daily') {
    const totals = getDayTotals(state.selectedDate);
    const activeOnly = (options.dailyScope || 'active') !== 'all';
    const q = (state.dailySearch || '').trim().toLowerCase();

    const rows = [];
    (state.data.people || []).forEach(person => {
      const entry = getPersonEntry(state.selectedDate, person.id);
      const hasToday = entry.cash > 0 || entry.invoice > 0 || entry.returnedCash > 0 || (entry.note && entry.note.trim() !== '');

      if (activeOnly) {
        if (!hasToday) return;
      } else {
        if (person.archived && !hasToday) return;
        if (state.dailyFilter === 'driver' && person.role !== 'driver') return;
        if (state.dailyFilter === 'staff' && person.role !== 'staff') return;
        if (state.dailyFilter === 'active_today' && !hasToday) return;
        if (state.dailyFilter === 'unsettled_month') {
          const mtCheck = getPersonMonthTotals(person.id, state.year, state.month);
          if (mtCheck.diff <= 0.001) return;
        }
        if (q) {
          const dispAr = getPersonDisplayName(person);
          const dispEn = getPersonEnglishName(person);
          if (!matchArabicSearch(dispAr, q) && !dispEn.toLowerCase().includes(q) && !matchArabicSearch(person.meta || '', q) && !String(person.num).includes(q)) {
            return;
          }
        }
      }

      const mt = getPersonMonthTotals(person.id, state.year, state.month);
      rows.push({ person, entry, mt });
    });

    let sumCashC = 0;
    let sumInvC = 0;
    let sumRetC = 0;
    rows.forEach(r => {
      sumCashC += toCents(r.entry.cash);
      sumInvC += toCents(r.entry.invoice);
      sumRetC += toCents(r.entry.returnedCash || 0);
    });

    const includeExtraRow = totals.extraAmount > 0 || (totals.extraNote && totals.extraNote.trim() !== '');
    if (includeExtraRow && activeOnly) {
      sumCashC += toCents(totals.extraAmount);
    }

    const lrm = isEn ? '' : '\u200E';
    const remValText = Math.abs(totals.remaining) < 0.001 && (totals.received > 0 || totals.totalOut > 0)
      ? (isEn ? '0.00 QAR (Matched ✓)' : '0 ✓ مطابق')
      : `${lrm}${totals.remaining > 0 ? '+' : '-'}${formatNumber(Math.abs(totals.remaining))} ${curr}`;
    const remColor = Math.abs(totals.remaining) < 0.001 ? 'corp-text-green' : (totals.remaining < 0 ? 'corp-text-red' : 'corp-text-amber');

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: meta.title,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Cash Received Today' : 'العهدة المستلمة اليوم', value: `${formatNumber(totals.received)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Total Disbursed & Extras' : 'إجمالي الموزع والمنصرف', value: `${formatNumber(totals.totalOut)} ${curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Daily Reconciliation' : 'المتبقي / الفرق (المطابقة)', value: remValText, colorClass: remColor },
        { label: isEn ? 'Invoices Submitted Today' : 'الفواتير المقدمة اليوم', value: `${formatNumber(totals.invoices)} ${curr}`, colorClass: 'corp-text-purple' }
      ]
    });

    let bodyRowsHtml = '';
    if (rows.length === 0 && !includeExtraRow) {
      bodyRowsHtml = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 20px;" class="corp-text-muted">
            ${isEn ? `No cash distributions or invoices recorded for ${state.selectedDate}.` : `لا توجد حركات مسجلة في تاريخ ${state.selectedDate}.`}
          </td>
        </tr>
      `;
    } else {
      rows.forEach((r, idx) => {
        const p = r.person;
        const e = r.entry;
        const pName = getPersonPrintDisplayName(p, isEn);
        const roleStr = p.role === 'staff' ? (isEn ? 'Staff' : 'ستاف') : (isEn ? 'Driver' : 'سائق');
        const metaStr = p.meta ? (isEn ? translateFinancialTextToEnglish(p.meta) : p.meta) : '';
        const roleMeta = metaStr && metaStr !== '-' ? `${roleStr} (${metaStr})` : roleStr;
        const noteStr = e.note ? (isEn ? translateFinancialTextToEnglish(e.note) : e.note) : '-';
        const st = formatSettlementStatusForPrint(r.mt.cash, r.mt.invoice, r.mt.returnedCash, isEn);

        bodyRowsHtml += `
          <tr>
            <td style="text-align: center; font-weight: 700;">${idx + 1}</td>
            <td style="text-align: ${txtAlign}; font-weight: 700;">${escapeHtml(pName)} <small class="corp-text-muted">(#${p.num})</small></td>
            <td style="text-align: center; font-size: 8pt;">${escapeHtml(roleMeta)}</td>
            <td class="corp-num ${e.cash > 0 ? 'corp-text-green' : 'corp-text-muted'}" style="text-align: ${numAlign};">${e.cash > 0 ? `${formatNumber(e.cash)} ${curr}` : '-'}</td>
            <td class="corp-num ${e.invoice > 0 ? 'corp-text-purple' : 'corp-text-muted'}" style="text-align: ${numAlign};">${e.invoice > 0 ? `${formatNumber(e.invoice)} ${curr}` : '-'}</td>
            <td class="corp-num ${e.returnedCash > 0 ? 'corp-text-blue' : 'corp-text-muted'}" style="text-align: ${numAlign};">${e.returnedCash > 0 ? `${formatNumber(e.returnedCash)} ${curr}` : '-'}</td>
            <td style="text-align: ${txtAlign};">${escapeHtml(noteStr)}</td>
            <td style="text-align: center; font-size: 7.8pt;" class="${st.cls}">${escapeHtml(st.text)}</td>
          </tr>
        `;
      });

      if (includeExtraRow) {
        const exNote = totals.extraNote ? (isEn ? translateFinancialTextToEnglish(totals.extraNote) : totals.extraNote) : '-';
        const exTag = totals.excludeFromCompany
          ? (isEn ? 'Excluded (Side Expense)' : 'مستبعد من الشركة')
          : (isEn ? 'General Petty Expense' : 'مصروف نثريات عام');
        bodyRowsHtml += `
          <tr style="background: #fffbeb !important;">
            <td style="text-align: center; font-weight: 700;">+</td>
            <td style="text-align: ${txtAlign}; font-weight: 800;">${isEn ? 'External / General Petty Expense' : 'نثريات / مصروف عام خارجي'}</td>
            <td style="text-align: center; font-size: 8pt;">${escapeHtml(exTag)}</td>
            <td class="corp-num corp-text-amber" style="text-align: ${numAlign};">${formatNumber(totals.extraAmount)} ${curr}</td>
            <td style="text-align: ${numAlign};">-</td>
            <td style="text-align: ${numAlign};">-</td>
            <td style="text-align: ${txtAlign};">${escapeHtml(exNote)}</td>
            <td style="text-align: center;">-</td>
          </tr>
        `;
      }
    }

    const netRemFormatted = totals.netRemainingWithReturned < 0
      ? `${lrm}-${formatNumber(Math.abs(totals.netRemainingWithReturned))}`
      : `${totals.netRemainingWithReturned > 0 ? lrm + '+' : ''}${formatNumber(totals.netRemainingWithReturned)}`;
    const returnedSubCallout = totals.returnedCashTotal > 0
      ? `<div class="corp-summary-callout">
           ${isEn
             ? `Note: Returned Cash in Hand recorded in table = +${formatNumber(totals.returnedCashTotal)} QAR • Net Balance if added to Received = ${netRemFormatted} QAR.`
             : `ملاحظة مطابقة: مسجل في «كاش مرتجع باليد» بالجدول ${lrm}+${formatNumber(totals.returnedCashTotal)} ر.ق • الصافي في حال إضافته للمستلم = ${netRemFormatted} ر.ق.`}
         </div>`
      : '';

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Total Disbursed Today in Words:' : 'إجمالي المنصرف اليومي كتابة بالحروف:',
      tafqeetAmount: fromCents(sumCashC)
    });

    return `
      <div class="corp-print-sheet" dir="${dir}">
        ${headerHtml}
        <table class="corp-print-table">
          <thead>
            <tr>
              <th style="width: 4%; text-align: center;">${isEn ? '#' : 'م'}</th>
              <th style="width: 20%; text-align: ${txtAlign};">${isEn ? 'Recipient Name' : 'اسم السائق / الموظف'}</th>
              <th style="width: 13%; text-align: center;">${isEn ? 'Role / Vehicle' : 'الفئة / المركبة'}</th>
              <th style="width: 12%; text-align: ${numAlign};">${isEn ? 'Cash Issued' : 'النقدية المستلمة'}</th>
              <th style="width: 12%; text-align: ${numAlign};">${isEn ? 'Invoices' : 'الفواتير المقدمة'}</th>
              <th style="width: 11%; text-align: ${numAlign};">${isEn ? 'Returned Cash' : 'كاش مرتجع'}</th>
              <th style="width: 16%; text-align: ${txtAlign};">${isEn ? 'Description / Notes' : 'البيان والملاحظات'}</th>
              <th style="width: 12%; text-align: center;">${isEn ? 'Month Balance' : 'موقف الشهر'}</th>
            </tr>
          </thead>
          <tbody>${bodyRowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="text-align: ${txtAlign};">${isEn ? `TOTAL FOR THE DAY (${rows.length} Entries)` : `المجموع الكلي لليوم (${rows.length} سطر)`}</td>
              <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(fromCents(sumCashC))} ${curr}</td>
              <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(fromCents(sumInvC))} ${curr}</td>
              <td class="corp-num corp-text-blue" style="text-align: ${numAlign};">${formatNumber(fromCents(sumRetC))} ${curr}</td>
              <td colspan="2" style="text-align: center; font-size: 8pt;">
                ${isEn ? `Drivers: ${formatNumber(totals.driversDistributed)} | Staff: ${formatNumber(totals.staffDistributed)}` : `سائقين: ${formatNumber(totals.driversDistributed)} | ستاف: ${formatNumber(totals.staffDistributed)}`}
              </td>
            </tr>
          </tfoot>
        </table>
        ${returnedSubCallout}
        ${footerHtml}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 2. TAB 2: MONTHLY CONSOLIDATED MATRIX STATEMENT
  // --------------------------------------------------------------------------
  if (reportType === 'monthly') {
    const daysCount = getDaysInMonth(state.year, state.month);
    const viewMode = state.monthlyViewMode || 'cash';
    const q = (state.monthlySearch || '').trim().toLowerCase();

    const shortEnDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const shortArDays = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
    const activeDays = [];

    let monthRecC = 0;
    let monthDistC = 0;
    let monthExtraC = 0;
    let monthInvC = 0;

    for (let d = 1; d <= daysCount; d++) {
      const dow = getDayOfWeekIndex(state.year, state.month, d);
      const isFri = dow === 5;
      const dateKey = formatDateKey(state.year, state.month, d);
      const dt = getDayTotals(dateKey);
      monthRecC += toCents(dt.received);
      monthDistC += toCents(dt.distributed);
      monthExtraC += toCents(dt.extraAmount);
      monthInvC += toCents(dt.invoices);

      if (state.hideFridaysInMonthly && isFri) continue;
      activeDays.push({
        d,
        isFri,
        shortDay: isEn ? shortEnDays[dow] : shortArDays[dow],
        dateKey,
        dt
      });
    }

    const monthRec = fromCents(monthRecC);
    const monthDist = fromCents(monthDistC);
    const monthInv = fromCents(monthInvC);
    const monthDiff = fromCents(monthRecC - (monthDistC + monthExtraC));
    const monthRowDiff = fromCents(monthRecC - monthDistC);

    const modeTitle = viewMode === 'invoices'
      ? (isEn ? 'Invoices Mode' : 'عرض الفواتير')
      : viewMode === 'both'
        ? (isEn ? 'Cash + Invoices Mode' : 'النقدية + الفواتير')
        : (isEn ? 'Cash Disbursed Mode' : 'عرض النقدية المستلمة');

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: `${meta.title} (${modeTitle.toUpperCase()})`,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Month Total Received' : 'إجمالي المستلم بالشهر', value: `${formatNumber(monthRec)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Month Total Distributed' : 'إجمالي الموزع بالشهر', value: `${formatNumber(monthDist)} ${curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Month Net Variance' : 'الفرق / المتبقي بالشهر', value: Math.abs(monthDiff) < 0.001 && monthRec > 0 ? (isEn ? '0 (Matched ✓)' : '0 ✓ مطابق') : `${monthDiff > 0 ? '+' : ''}${formatNumber(monthDiff)} ${curr}`, colorClass: Math.abs(monthDiff) < 0.001 ? 'corp-text-green' : (monthDiff < 0 ? 'corp-text-red' : 'corp-text-amber') },
        { label: isEn ? 'Month Total Invoices' : 'إجمالي فواتير الشهر', value: `${formatNumber(monthInv)} ${curr}`, colorClass: 'corp-text-purple' }
      ]
    });

    const peopleSource = q ? (state.data.people || []) : getReportablePeople(state.year);
    const peopleRows = [];
    peopleSource.forEach(person => {
      const dispAr = getPersonDisplayName(person);
      const dispEn = getPersonEnglishName(person);
      if (q && !matchArabicSearch(dispAr, q) && !dispEn.toLowerCase().includes(q) && !matchArabicSearch(person.meta || '', q) && !String(person.num).includes(q)) {
        return;
      }
      const pmt = getPersonMonthTotals(person.id, state.year, state.month);
      if (state.showOnlyActiveInMonthly && pmt.cash === 0 && pmt.invoice === 0) return;
      peopleRows.push({ person, pmt });
    });

    let matrixHtml = `
      <table class="corp-print-matrix-table">
        <colgroup>
          <col style="width: 11.5%;">
          <col style="width: 3.5%;">
          ${activeDays.map(() => `<col style="width: ${(74 / Math.max(activeDays.length, 1)).toFixed(2)}%;">`).join('')}
          <col style="width: 5.5%;">
          <col style="width: 5.5%;">
        </colgroup>
        <thead>
          <tr>
            <th class="col-matrix-name">${isEn ? '# / Name' : '# / الاسم'}</th>
            <th>${isEn ? 'Role' : 'الفئة'}</th>
            ${activeDays.map(day => `<th><div>${day.d}</div><div style="font-size: 5.5pt; font-weight: 600; color: #475569;">${day.shortDay}</div></th>`).join('')}
            <th>${isEn ? 'Cash Tot' : 'نقدية'}</th>
            <th>${isEn ? 'Inv Tot' : 'فواتير'}</th>
          </tr>
        </thead>
        <tbody>
          <tr class="corp-matrix-rec-row">
            <td class="col-matrix-name">${isEn ? 'Daily Received' : 'المستلم اليومي'}</td>
            <td>${isEn ? 'In' : 'وارد'}</td>
            ${activeDays.map(day => `<td>${day.dt.received > 0 ? formatNumber(day.dt.received) : '-'}</td>`).join('')}
            <td>${formatNumber(monthRec)}</td>
            <td>-</td>
          </tr>
          <tr class="corp-matrix-dist-row">
            <td class="col-matrix-name">${isEn ? 'Daily Disbursed' : 'الموزع اليومي'}</td>
            <td>${isEn ? 'Out' : 'منصرف'}</td>
            ${activeDays.map(day => `<td>${day.dt.distributed > 0 ? formatNumber(day.dt.distributed) : '-'}</td>`).join('')}
            <td>${formatNumber(monthDist)}</td>
            <td>${formatNumber(monthInv)}</td>
          </tr>
          <tr class="corp-matrix-diff-row">
            <td class="col-matrix-name">${isEn ? 'Daily Variance' : 'الفرق اليومي'}</td>
            <td>${isEn ? 'Net' : 'فرق'}</td>
            ${activeDays.map(day => {
              const hasAct = day.dt.received > 0 || day.dt.totalOut > 0;
              if (!hasAct) return '<td>-</td>';
              if (Math.abs(day.dt.remaining) < 0.001) return '<td class="corp-text-green">0✓</td>';
              if (day.dt.remaining < 0) return `<td class="corp-text-red">${formatNumber(day.dt.remaining)}</td>`;
              return `<td class="corp-text-amber">+${formatNumber(day.dt.remaining)}</td>`;
            }).join('')}
            <td class="${Math.abs(monthRowDiff) < 0.001 ? 'corp-text-green' : (monthRowDiff < 0 ? 'corp-text-red' : 'corp-text-amber')}">${Math.abs(monthRowDiff) < 0.001 ? '0✓' : (monthRowDiff > 0 ? '+' : '') + formatNumber(monthRowDiff)}</td>
            <td>-</td>
          </tr>
          ${peopleRows.map(({ person, pmt }) => {
            const pName = getPersonPrintDisplayName(person, isEn);
            const rShort = person.role === 'staff' ? (isEn ? 'Stf' : 'ستاف') : (isEn ? 'Drv' : 'سائق');
            const cells = activeDays.map(day => {
              const e = getPersonEntry(day.dateKey, person.id);
              if (viewMode === 'cash') return `<td>${e.cash > 0 ? formatNumber(e.cash) : '-'}</td>`;
              if (viewMode === 'invoices') return `<td>${e.invoice > 0 ? formatNumber(e.invoice) : '-'}</td>`;
              if (e.cash > 0 && e.invoice > 0) return `<td>${formatNumber(e.cash)}/${formatNumber(e.invoice)}</td>`;
              if (e.cash > 0) return `<td>${formatNumber(e.cash)}</td>`;
              if (e.invoice > 0) return `<td class="corp-text-purple">${isEn ? 'I:' : 'ف:'}${formatNumber(e.invoice)}</td>`;
              return '<td>-</td>';
            }).join('');
            return `
              <tr>
                <td class="col-matrix-name">${person.num}. ${escapeHtml(pName)}</td>
                <td>${rShort}</td>
                ${cells}
                <td class="corp-text-green">${pmt.cash > 0 ? formatNumber(pmt.cash) : '0'}</td>
                <td class="corp-text-purple">${pmt.invoice > 0 ? formatNumber(pmt.invoice) : '0'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td class="col-matrix-name">${isEn ? `GRAND TOTAL (${peopleRows.length})` : `الإجمالي العام (${peopleRows.length})`}</td>
            <td>${isEn ? 'All' : 'الكل'}</td>
            ${activeDays.map(day => {
              const val = viewMode === 'invoices' ? day.dt.invoices : day.dt.distributed;
              return `<td>${val > 0 ? formatNumber(val) : '-'}</td>`;
            }).join('')}
            <td class="corp-text-green">${formatNumber(monthDist)}</td>
            <td class="corp-text-purple">${formatNumber(monthInv)}</td>
          </tr>
        </tfoot>
      </table>
    `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Month Total Disbursed in Words:' : 'إجمالي الموزع الشهري كتابة بالحروف:',
      tafqeetAmount: viewMode === 'invoices' ? monthInv : monthDist
    });

    return `<div class="corp-print-sheet" dir="${dir}">${headerHtml}${matrixHtml}${footerHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // 4. TAB 4: INDIVIDUAL PERSON ACCOUNT LEDGER
  // --------------------------------------------------------------------------
  if (reportType === 'person') {
    const person = state.data.people.find(p => p.id === state.selectedPersonId) || state.data.people[0];
    if (!person) {
      return `<div class="corp-print-sheet" dir="${dir}"><p>${isEn ? 'No person selected.' : 'لم يتم اختيار شخص.'}</p></div>`;
    }

    const pName = getPersonPrintDisplayName(person, isEn);
    const roleStr = person.role === 'staff' ? (isEn ? 'Staff' : 'موظف ستاف') : (isEn ? 'Driver' : 'سائق');
    const metaStr = person.meta ? (isEn ? translateFinancialTextToEnglish(person.meta) : person.meta) : (isEn ? 'Not Specified' : 'غير محدد');

    const isYearScope = state.personSelectedMonth === 'all';
    let startMonth = state.month;
    let endMonth = state.month;
    if (isYearScope) {
      startMonth = 1;
      endMonth = 12;
    } else if (state.personSelectedMonth !== 'current' && state.personSelectedMonth) {
      const pm = parseInt(state.personSelectedMonth, 10);
      if (!isNaN(pm) && pm >= 1 && pm <= 12) {
        startMonth = pm;
        endMonth = pm;
      }
    }

    const customStart = (state.personCustomStartDate && /^\d{4}-\d{2}-\d{2}$/.test(state.personCustomStartDate))
      ? state.personCustomStartDate
      : '';
    const defaultStartDateKey = formatDateKey(state.year, startMonth, 1);
    const effectiveStartDateKey = customStart || defaultStartDateKey;
    const rawOpeningBal = getPersonBalanceBeforeDate(person.id, effectiveStartDateKey);
    const openingBal = (state.personIncludeOpening !== false) ? rawOpeningBal : 0;
    const hasOpening = Math.abs(openingBal) > 0.001;

    const periodDesc = customStart
      ? (isEn ? `From ${customStart} (${state.year})` : `من تاريخ ${customStart} (${state.year})`)
      : isYearScope
        ? (isEn ? `Full Year ${state.year}` : `سنة ${state.year} كاملة`)
        : (isEn ? `${ENGLISH_MONTHS[startMonth]} ${state.year}` : `شهر ${ARABIC_MONTHS[startMonth]} ${state.year}`);

    const rows = [];
    const loopStartMonth = customStart ? Math.min(startMonth, parseDateParts(customStart).m) : startMonth;
    for (let m = loopStartMonth; m <= endMonth; m++) {
      const daysCount = getDaysInMonth(state.year, m);
      for (let d = 1; d <= daysCount; d++) {
        const dateKey = formatDateKey(state.year, m, d);
        if (customStart && dateKey < customStart) continue;
        if (!customStart && m < startMonth) continue;
        const entry = getPersonEntry(dateKey, person.id);
        if (entry.cash > 0 || entry.invoice > 0 || entry.returnedCash > 0 || (entry.note && entry.note.trim() !== '')) {
          rows.push({
            dateKey,
            d,
            m,
            y: state.year,
            dayName: isEn ? getEnglishDayName(state.year, m, d) : getArabicDayName(state.year, m, d),
            cash: entry.cash,
            invoice: entry.invoice,
            returnedCash: entry.returnedCash || 0,
            note: entry.note || ''
          });
        }
      }
    }

    let totalCashC = 0;
    let totalInvC = 0;
    let totalRetC = 0;
    let runningC = toCents(openingBal);

    let ledgerRowsHtml = '';
    if (hasOpening) {
      const lrmOp = isEn ? '' : '\u200E';
      const opTxt = openingBal > 0
        ? (isEn ? `+${formatNumber(openingBal)} QAR (Brought Forward Custody)` : `${lrmOp}+${formatNumber(openingBal)} ر.ق (متبقي بذمته مرحل)`)
        : (isEn ? `-${formatNumber(Math.abs(openingBal))} QAR (Brought Forward Credit)` : `${lrmOp}-${formatNumber(Math.abs(openingBal))} ر.ق (له فرق مرحل)`);
      ledgerRowsHtml += `
        <tr style="background: #f8fafc !important; font-weight: 700;">
          <td style="text-align: center;">-</td>
          <td style="text-align: center; white-space: nowrap;">${escapeHtml(effectiveStartDateKey)}</td>
          <td style="text-align: center;">-</td>
          <td colspan="4" style="text-align: ${txtAlign};" class="corp-text-muted">${isEn ? 'Prior Opening Balance Brought Forward' : 'رصيد سابق مرحّل من الفترات السابقة'}</td>
          <td class="${openingBal > 0 ? 'corp-text-amber' : 'corp-text-blue'}" style="text-align: ${numAlign}; font-variant-numeric: tabular-nums;">${escapeHtml(opTxt)}</td>
        </tr>
      `;
    }

    if (rows.length === 0 && !hasOpening) {
      ledgerRowsHtml = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 20px;" class="corp-text-muted">
            ${isEn ? `No transactions recorded for ${escapeHtml(pName)} during ${escapeHtml(periodDesc)}.` : `لا توجد حركات مسجلة لـ ${escapeHtml(pName)} خلال ${escapeHtml(periodDesc)}.`}
          </td>
        </tr>
      `;
    } else {
      const computedRows = rows.map(r => {
        const cC = toCents(r.cash);
        const iC = toCents(r.invoice);
        const retC = toCents(r.returnedCash);
        totalCashC += cC;
        totalInvC += iC;
        totalRetC += retC;
        runningC += (cC - (iC + retC));

        const runVal = fromCents(runningC);
        let balTxt = isEn ? '0.00 QAR (Settled ✓)' : '0.00 ر.ق (مصفى ✓)';
        let balCls = 'corp-text-green';
        const lrm = isEn ? '' : '\u200E';
        if (runningC > 0) {
          balTxt = isEn ? `+${formatNumber(runVal)} QAR (In Custody)` : `${lrm}+${formatNumber(runVal)} ر.ق (بعهدته)`;
          balCls = 'corp-text-amber';
        } else if (runningC < 0) {
          balTxt = isEn ? `-${formatNumber(Math.abs(runVal))} QAR (Credit Due)` : `${lrm}-${formatNumber(Math.abs(runVal))} ر.ق (له فرق)`;
          balCls = 'corp-text-blue';
        }

        const dateFmt = isEn
          ? `${r.d} ${ENGLISH_MONTHS[r.m]} ${r.y}`
          : `${r.d} ${ARABIC_MONTHS[r.m]} ${r.y}`;
        const noteFmt = r.note ? (isEn ? translateFinancialTextToEnglish(r.note) : r.note) : '-';
        return { r, dateFmt, noteFmt, balTxt, balCls };
      });

      const orderedRows = options.sortOrder === 'desc' ? [...computedRows].reverse() : computedRows;
      orderedRows.forEach(({ r, dateFmt, noteFmt, balTxt, balCls }, idx) => {
        ledgerRowsHtml += `
          <tr>
            <td style="text-align: center; font-weight: 700;">${idx + 1}</td>
            <td style="text-align: center; font-weight: 700; white-space: nowrap;">${escapeHtml(dateFmt)}</td>
            <td style="text-align: center; white-space: nowrap;">${escapeHtml(r.dayName)}</td>
            <td class="corp-num ${r.cash > 0 ? 'corp-text-green' : 'corp-text-muted'}" style="text-align: ${numAlign};">${r.cash > 0 ? `${formatNumber(r.cash)} ${curr}` : '-'}</td>
            <td class="corp-num ${r.invoice > 0 ? 'corp-text-purple' : 'corp-text-muted'}" style="text-align: ${numAlign};">${r.invoice > 0 ? `${formatNumber(r.invoice)} ${curr}` : '-'}</td>
            <td class="corp-num ${r.returnedCash > 0 ? 'corp-text-blue' : 'corp-text-muted'}" style="text-align: ${numAlign};">${r.returnedCash > 0 ? `${formatNumber(r.returnedCash)} ${curr}` : '-'}</td>
            <td style="text-align: ${txtAlign};">${escapeHtml(noteFmt)}</td>
            <td class="${balCls}" style="text-align: ${numAlign}; font-variant-numeric: tabular-nums;">${escapeHtml(balTxt)}</td>
          </tr>
        `;
      });
    }

    const totalCash = fromCents(totalCashC);
    const totalAccountableCash = fromCents(totalCashC + toCents(openingBal));
    const totalInv = fromCents(totalInvC);
    const totalRet = fromCents(totalRetC);
    const netDiff = fromCents(runningC);
    const netPeriodOnly = fromCents(totalCashC - (totalInvC + totalRetC));

    const netStatusLabel = Math.abs(netDiff) < 0.001
      ? (isEn ? '0.00 QAR (Fully Settled ✓)' : '0.00 ر.ق (خالص ومصفى بالكامل ✓)')
      : netDiff > 0
        ? (isEn ? `+${formatNumber(netDiff)} QAR (Pending in Custody)` : `+${formatNumber(netDiff)} ر.ق (متبقي بذمته)`)
        : (isEn ? `-${formatNumber(Math.abs(netDiff))} QAR (Credit Due to Him)` : `-${formatNumber(Math.abs(netDiff))} ر.ق (له فرق مستحق)`);

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: meta.title,
      voucherNo: meta.voucherNo,
      periodText: `${periodDesc} | ${roleStr} (${metaStr})`,
      kpis: [
        { label: hasOpening ? (isEn ? 'Total Cash (Incl. Opening)' : 'إجمالي النقدية (شامل المرحل)') : (isEn ? 'Total Cash Received' : 'إجمالي النقدية المسلمة'), value: `${formatNumber(totalAccountableCash)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Total Approved Invoices' : 'إجمالي الفواتير المقدمة', value: `${formatNumber(totalInv)} ${curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Total Returned Cash' : 'إجمالي الكاش المرتجع', value: `${formatNumber(totalRet)} ${curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Closing Net Balance' : 'صافي الرصيد النهائي', value: netStatusLabel, colorClass: Math.abs(netDiff) < 0.001 ? 'corp-text-green' : (netDiff > 0 ? 'corp-text-amber' : 'corp-text-blue') }
      ]
    });

    const tfootHtml = hasOpening
      ? `
        <tr>
          <td colspan="3" style="text-align: ${txtAlign};">${isEn ? 'Current Period Movements Subtotal' : 'مجموع حركات الفترة الحالية فقط'}</td>
          <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(totalCash)} ${curr}</td>
          <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(totalInv)} ${curr}</td>
          <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(totalRet)} ${curr}</td>
          <td colspan="2" style="text-align: ${numAlign};">${isEn ? `Period Net: ${formatNumber(netPeriodOnly)} QAR` : `صافي حركات الفترة: ${formatNumber(netPeriodOnly)} ر.ق`}</td>
        </tr>
        <tr>
          <td colspan="3" style="text-align: ${txtAlign};">${isEn ? `GRAND TOTAL (Incl. Opening ${openingBal > 0 ? '+' : ''}${formatNumber(openingBal)} QAR)` : `الإجمالي الشامل (مع رصيد سابق ${openingBal > 0 ? '+' : ''}${formatNumber(openingBal)} ر.ق)`}</td>
          <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(totalAccountableCash)} ${curr}</td>
          <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(totalInv)} ${curr}</td>
          <td class="corp-num corp-text-blue" style="text-align: ${numAlign};">${formatNumber(totalRet)} ${curr}</td>
          <td colspan="2" style="text-align: ${numAlign};">${escapeHtml(netStatusLabel)}</td>
        </tr>
      `
      : `
        <tr>
          <td colspan="3" style="text-align: ${txtAlign};">${isEn ? `PERIOD GRAND TOTAL (${rows.length} Entries)` : `التوتال الكلي للفترة (${rows.length} حركة)`}</td>
          <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(totalCash)} ${curr}</td>
          <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(totalInv)} ${curr}</td>
          <td class="corp-num corp-text-blue" style="text-align: ${numAlign};">${formatNumber(totalRet)} ${curr}</td>
          <td colspan="2" style="text-align: ${numAlign};">${escapeHtml(netStatusLabel)}</td>
        </tr>
      `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: Math.abs(netDiff) > 0.001
        ? (isEn ? 'Closing Net Balance in Words:' : 'صافي الرصيد النهائي كتابة بالحروف:')
        : (isEn ? 'Total Settled Invoices in Words:' : 'إجمالي الفواتير المسواة كتابة بالحروف:'),
      tafqeetAmount: Math.abs(netDiff) > 0.001 ? Math.abs(netDiff) : totalInv,
      sig1: isEn ? `Account Holder Signature (${pName})` : `توقيع صاحب الحساب (${pName})`,
      sig2: isEn ? 'Petty Cash Custodian' : 'مسؤول العهدة والصندوق',
      sig3: isEn ? 'Accountant / Management Approval' : 'اعتماد المحاسب / الإدارة المالية'
    });

    return `
      <div class="corp-print-sheet" dir="${dir}">
        ${headerHtml}
        <table class="corp-print-table">
          <thead>
            <tr>
              <th style="width: 4%; text-align: center;">${isEn ? '#' : 'م'}</th>
              <th style="width: 14%; text-align: center;">${isEn ? 'Date' : 'التاريخ'}</th>
              <th style="width: 10%; text-align: center;">${isEn ? 'Day' : 'اليوم'}</th>
              <th style="width: 13%; text-align: ${numAlign};">${isEn ? 'Cash Received' : 'المستلم (ر.ق)'}</th>
              <th style="width: 13%; text-align: ${numAlign};">${isEn ? 'Invoices' : 'الفواتير المقدمة'}</th>
              <th style="width: 12%; text-align: ${numAlign};">${isEn ? 'Returned Cash' : 'كاش مرتجع'}</th>
              <th style="width: 18%; text-align: ${txtAlign};">${isEn ? 'Description / Notes' : 'البيان / الملاحظات'}</th>
              <th style="width: 16%; text-align: ${numAlign};">${isEn ? 'Running Balance' : 'الرصيد التراكمي'}</th>
            </tr>
          </thead>
          <tbody>${ledgerRowsHtml}</tbody>
          <tfoot>${tfootHtml}</tfoot>
        </table>
        ${footerHtml}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 5. TAB 5: ANNUAL & MULTI-MONTH SUMMARY STATEMENT
  // --------------------------------------------------------------------------
  if (reportType === 'annual') {
    const fromM = Math.min(state.annualFromMonth || 1, state.annualToMonth || 12);
    const toM = Math.max(state.annualFromMonth || 1, state.annualToMonth || 12);
    const isInv = state.annualDataType === 'invoices';
    const monthsRange = [];
    for (let m = fromM; m <= toM; m++) monthsRange.push(m);

    const shortEnM = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthSummary = {};
    let grandRecC = 0;
    let grandDistC = 0;
    let grandInvC = 0;

    monthsRange.forEach(m => {
      const daysCount = getDaysInMonth(state.year, m);
      let recC = 0;
      let distC = 0;
      let invC = 0;
      for (let d = 1; d <= daysCount; d++) {
        const dt = getDayTotals(formatDateKey(state.year, m, d));
        recC += toCents(dt.received);
        distC += toCents(dt.distributed);
        invC += toCents(dt.invoices);
      }
      monthSummary[m] = { rec: fromCents(recC), dist: fromCents(distC), inv: fromCents(invC) };
      grandRecC += recC;
      grandDistC += distC;
      grandInvC += invC;
    });

    const grandRec = fromCents(grandRecC);
    const grandDist = fromCents(grandDistC);
    const grandInv = fromCents(grandInvC);
    const annualPeople = getReportablePeople(state.year);
    const modeLabel = isInv
      ? (isEn ? 'Submitted Invoices Grid' : 'جدول الفواتير المقدمة')
      : (isEn ? 'Disbursed Cash Grid' : 'جدول المبالغ المستلمة');

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: `${meta.title} (${modeLabel.toUpperCase()})`,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Selected Months' : 'نطاق الشهور', value: `${monthsRange.length} ${isEn ? 'Months' : 'شهور'}`, colorClass: '' },
        { label: isEn ? 'Total Cash Received' : 'إجمالي المستلم بالفترة', value: `${formatNumber(grandRec)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Total Disbursed to People' : 'إجمالي الموزع بالفترة', value: `${formatNumber(grandDist)} ${curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Total Submitted Invoices' : 'إجمالي الفواتير بالفترة', value: `${formatNumber(grandInv)} ${curr}`, colorClass: 'corp-text-purple' }
      ]
    });

    const tableHtml = `
      <table class="corp-print-matrix-table is-annual-matrix">
        <colgroup>
          <col style="width: 16%;">
          <col style="width: 5.5%;">
          ${monthsRange.map(() => `<col style="width: ${(62.5 / Math.max(monthsRange.length, 1)).toFixed(2)}%;">`).join('')}
          <col style="width: 8%;">
          <col style="width: 8%;">
        </colgroup>
        <thead>
          <tr>
            <th class="col-matrix-name">${isEn ? '# / Name' : '# / الاسم'}</th>
            <th>${isEn ? 'Role' : 'الفئة'}</th>
            ${monthsRange.map(m => `<th>${isEn ? shortEnM[m] : ARABIC_MONTHS[m]}</th>`).join('')}
            <th>${isEn ? 'Period Cash' : 'إجمالي النقدية'}</th>
            <th>${isEn ? 'Period Inv.' : 'إجمالي الفواتير'}</th>
          </tr>
        </thead>
        <tbody>
          <tr class="corp-matrix-rec-row">
            <td class="col-matrix-name">${isEn ? 'Monthly Cash Received' : 'توتال المستلم بالشهر'}</td>
            <td>${isEn ? 'In' : 'وارد'}</td>
            ${monthsRange.map(m => `<td>${monthSummary[m].rec > 0 ? formatNumber(monthSummary[m].rec) : '-'}</td>`).join('')}
            <td>${formatNumber(grandRec)}</td>
            <td>-</td>
          </tr>
          <tr class="corp-matrix-dist-row">
            <td class="col-matrix-name">${isEn ? 'Monthly Cash Disbursed' : 'توتال الموزع بالشهر'}</td>
            <td>${isEn ? 'Out' : 'منصرف'}</td>
            ${monthsRange.map(m => `<td>${monthSummary[m].dist > 0 ? formatNumber(monthSummary[m].dist) : '-'}</td>`).join('')}
            <td>${formatNumber(grandDist)}</td>
            <td>${formatNumber(grandInv)}</td>
          </tr>
          ${annualPeople.length === 0
            ? `<tr><td colspan="${monthsRange.length + 4}" style="padding: 18px; text-align: center;" class="corp-text-muted">${isEn ? 'No personnel records found for this year.' : 'لا يوجد أشخاص مسجلون لهذه السنة.'}</td></tr>`
            : annualPeople.map(person => {
                const pName = getPersonPrintDisplayName(person, isEn);
                const rShort = person.role === 'staff' ? (isEn ? 'Staff' : 'ستاف') : (isEn ? 'Driver' : 'سائق');
                let pCashC = 0;
                let pInvC = 0;
                const mCells = monthsRange.map(m => {
                  const mt = getPersonMonthTotals(person.id, state.year, m);
                  pCashC += toCents(mt.cash);
                  pInvC += toCents(mt.invoice);
                  const val = isInv ? mt.invoice : mt.cash;
                  return `<td>${val > 0 ? formatNumber(val) : '-'}</td>`;
                }).join('');
                return `
                  <tr>
                    <td class="col-matrix-name">${person.num}. ${escapeHtml(pName)}</td>
                    <td>${rShort}</td>
                    ${mCells}
                    <td class="corp-text-green">${formatNumber(fromCents(pCashC))}</td>
                    <td class="corp-text-purple">${formatNumber(fromCents(pInvC))}</td>
                  </tr>
                `;
              }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td class="col-matrix-name">${isEn ? `GRAND TOTAL (${annualPeople.length})` : `التوتال العام (${annualPeople.length})`}</td>
            <td>${isEn ? 'All' : 'الكل'}</td>
            ${monthsRange.map(m => {
              const val = isInv ? monthSummary[m].inv : monthSummary[m].dist;
              return `<td>${val > 0 ? formatNumber(val) : '-'}</td>`;
            }).join('')}
            <td class="corp-text-green">${formatNumber(grandDist)}</td>
            <td class="corp-text-purple">${formatNumber(grandInv)}</td>
          </tr>
        </tfoot>
      </table>
    `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isInv
        ? (isEn ? 'Total Period Invoices in Words:' : 'إجمالي فواتير الفترة كتابة بالحروف:')
        : (isEn ? 'Total Period Disbursed in Words:' : 'إجمالي الموزع بالفترة كتابة بالحروف:'),
      tafqeetAmount: isInv ? grandInv : grandDist
    });

    return `<div class="corp-print-sheet" dir="${dir}">${headerHtml}${tableHtml}${footerHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // 6. TAB 6: PEOPLE DIRECTORY & ANNUAL CUSTODY STANDING
  // --------------------------------------------------------------------------
  if (reportType === 'people') {
    let list = [...(state.data.people || [])];
    if (state.peopleManageFilter === 'active_only') {
      list = list.filter(p => !p.archived);
    } else if (state.peopleManageFilter === 'archived') {
      list = list.filter(p => !!p.archived);
    } else if (state.peopleManageFilter === 'driver') {
      list = list.filter(p => !p.archived && p.role === 'driver');
    } else if (state.peopleManageFilter === 'staff') {
      list = list.filter(p => !p.archived && p.role === 'staff');
    } else if (state.peopleManageFilter === 'active') {
      list = list.filter(p => hasPersonAnyEntryInYear(p.id, state.year));
    }

    if (state.peopleManageSearch) {
      const q = state.peopleManageSearch.trim();
      list = list.filter(p =>
        matchArabicSearch(p.name, q) ||
        getPersonEnglishName(p).toLowerCase().includes(q.toLowerCase()) ||
        matchArabicSearch(p.meta, q) ||
        String(p.num).includes(q)
      );
    }

    const driversCnt = list.filter(p => p.role === 'driver').length;
    const staffCnt = list.filter(p => p.role === 'staff').length;
    let sumCashC = 0;
    let sumInvC = 0;
    let sumRetC = 0;

    const rowsHtml = list.length === 0
      ? `<tr><td colspan="8" style="text-align: center; padding: 20px;" class="corp-text-muted">${isEn ? 'No personnel records match the current filter.' : 'لا توجد أسماء مطابقة للفلتر الحالي.'}</td></tr>`
      : list.map((p, idx) => {
          const yt = getPersonYearTotals(p.id, state.year);
          sumCashC += toCents(yt.cash);
          sumInvC += toCents(yt.invoice);
          sumRetC += toCents(yt.returnedCash);
          const pName = getPersonPrintDisplayName(p, isEn);
          const roleTxt = (p.role === 'staff' ? (isEn ? 'Staff' : 'ستاف') : (isEn ? 'Driver' : 'سائق')) + (p.archived ? (isEn ? ' (Archived)' : ' (مؤرشف)') : '');
          const metaTxt = p.meta ? (isEn ? translateFinancialTextToEnglish(p.meta) : p.meta) : '-';
          const st = formatSettlementStatusForPrint(yt.cash, yt.invoice, yt.returnedCash, isEn);
          return `
            <tr>
              <td style="text-align: center; font-weight: 700;">${p.num || (idx + 1)}</td>
              <td style="text-align: ${txtAlign}; font-weight: 700;">${escapeHtml(pName)}</td>
              <td style="text-align: center;">${escapeHtml(roleTxt)}</td>
              <td style="text-align: ${txtAlign};">${escapeHtml(metaTxt)}</td>
              <td class="corp-num ${yt.cash > 0 ? 'corp-text-green' : 'corp-text-muted'}" style="text-align: ${numAlign};">${yt.cash > 0 ? `${formatNumber(yt.cash)} ${curr}` : '-'}</td>
              <td class="corp-num ${yt.invoice > 0 ? 'corp-text-purple' : 'corp-text-muted'}" style="text-align: ${numAlign};">${yt.invoice > 0 ? `${formatNumber(yt.invoice)} ${curr}` : '-'}</td>
              <td class="corp-num ${yt.returnedCash > 0 ? 'corp-text-blue' : 'corp-text-muted'}" style="text-align: ${numAlign};">${yt.returnedCash > 0 ? `${formatNumber(yt.returnedCash)} ${curr}` : '-'}</td>
              <td style="text-align: center; font-size: 8pt;" class="${st.cls}">${escapeHtml(st.text)}</td>
            </tr>
          `;
        }).join('');

    const netTotal = fromCents(sumCashC - (sumInvC + sumRetC));
    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: meta.title,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Listed Personnel' : 'إجمالي الأسماء بالكشف', value: `${list.length}`, colorClass: '' },
        { label: isEn ? 'Drivers / Staff Split' : 'سائقين / ستاف', value: isEn ? `${driversCnt} Drivers | ${staffCnt} Staff` : `${driversCnt} سائق | ${staffCnt} ستاف`, colorClass: 'corp-text-blue' },
        { label: isEn ? `Year ${state.year} Cash Issued` : `إجمالي نقدية ${state.year}`, value: `${formatNumber(fromCents(sumCashC))} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? `Year ${state.year} Invoices` : `إجمالي فواتير ${state.year}`, value: `${formatNumber(fromCents(sumInvC))} ${curr}`, colorClass: 'corp-text-purple' }
      ]
    });

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Total Annual Cash Issued in Words:' : 'إجمالي النقدية السنوية المسلمة كتابة بالحروف:',
      tafqeetAmount: fromCents(sumCashC)
    });

    return `
      <div class="corp-print-sheet" dir="${dir}">
        ${headerHtml}
        <table class="corp-print-table">
          <thead>
            <tr>
              <th style="width: 5%; text-align: center;">#</th>
              <th style="width: 22%; text-align: ${txtAlign};">${isEn ? 'Driver / Staff Name' : 'اسم السائق / الموظف'}</th>
              <th style="width: 11%; text-align: center;">${isEn ? 'Category' : 'الفئة'}</th>
              <th style="width: 16%; text-align: ${txtAlign};">${isEn ? 'Vehicle / Department' : 'المركبة / القسم'}</th>
              <th style="width: 11%; text-align: ${numAlign};">${isEn ? 'Year Cash' : 'نقدية السنة'}</th>
              <th style="width: 11%; text-align: ${numAlign};">${isEn ? 'Year Invoices' : 'فواتير السنة'}</th>
              <th style="width: 10%; text-align: ${numAlign};">${isEn ? 'Returned' : 'كاش مرتجع'}</th>
              <th style="width: 14%; text-align: center;">${isEn ? 'Financial Standing' : 'الموقف المالي'}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="4" style="text-align: ${txtAlign};">${isEn ? `GRAND TOTAL (${list.length} Personnel)` : `الإجمالي العام (${list.length} اسم)`}</td>
              <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(fromCents(sumCashC))} ${curr}</td>
              <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(fromCents(sumInvC))} ${curr}</td>
              <td class="corp-num corp-text-blue" style="text-align: ${numAlign};">${formatNumber(fromCents(sumRetC))} ${curr}</td>
              <td class="corp-num" style="text-align: center;">${isEn ? `Net: ${formatNumber(netTotal)} QAR` : `الصافي: ${formatNumber(netTotal)} ر.ق`}</td>
            </tr>
          </tfoot>
        </table>
        ${footerHtml}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 7. TAB 7: COMPANY CUSTODY FUND & SAFE RECONCILIATION
  // --------------------------------------------------------------------------
  if (reportType === 'custody') {
    const isDescCustody = options.sortOrder === 'desc';
    const yRecList = [...getCustodyReceiptsForYear(state.year)].sort((a, b) =>
      isDescCustody ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || '')
    );
    const ySetList = [...getCustodySettlementsForYear(state.year)].sort((a, b) =>
      isDescCustody ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || '')
    );
    const yearReceived = fromCents(yRecList.reduce((acc, r) => acc + toCents(r.amount), 0));
    const yearSettled = fromCents(ySetList.reduce((acc, s) => acc + toCents(s.amount), 0));
    const companyBalance = subMoney(yearReceived, yearSettled);

    let totalCustodyAllC = (state.data.custodyReceipts || []).reduce((acc, r) => acc + toCents(r.amount), 0);
    let totalDailyRecAllC = Object.values(state.data.dailyReceipts || {}).reduce((acc, v) => acc + toCents(v), 0);
    let totalRetAllC = 0;
    let totalAdvAllC = 0;
    let totalExtrasAllC = Object.values(state.data.dailyExtras || {}).reduce((acc, ex) => acc + toCents(ex && ex.amount), 0);
    for (const dayEntries of Object.values(state.data.entries || {})) {
      if (dayEntries) {
        for (const e of Object.values(dayEntries)) {
          if (e) {
            totalAdvAllC += toCents(e.cash);
            totalRetAllC += toCents(e.returnedCash || 0);
          }
        }
      }
    }
    const drawerInflowsC = totalCustodyAllC > 0 ? (totalCustodyAllC + totalRetAllC) : (totalDailyRecAllC + totalRetAllC);
    const drawerCash = fromCents(drawerInflowsC - (totalAdvAllC + totalExtrasAllC));

    const driverSummaryList = [];
    (state.data.people || []).forEach(p => {
      const mTot = getPersonMonthTotals(p.id, state.year, state.month);
      if (mTot.cash > 0 || mTot.invoice > 0 || mTot.returnedCash > 0) {
        driverSummaryList.push({ person: p, ...mTot });
      }
    });
    driverSummaryList.sort((a, b) => b.diff - a.diff);

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: meta.title,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Received from Company' : 'إجمالي المستلم من الشركة', value: `${formatNumber(yearReceived)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Invoice Batches Settled' : 'كشوف الفواتير المسلمة', value: `${formatNumber(yearSettled)} ${curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Pending Company Custody' : 'رصيد عهدة الشركة المعلق', value: `${formatNumber(companyBalance)} ${curr}`, colorClass: Math.abs(companyBalance) < 0.001 ? 'corp-text-green' : (companyBalance > 0 ? 'corp-text-amber' : 'corp-text-blue') },
        { label: isEn ? 'Actual Drawer Cash' : 'النقدية الفعلية بالدرج', value: `${formatNumber(drawerCash)} ${curr}`, colorClass: drawerCash >= 0 ? 'corp-text-blue' : 'corp-text-red' }
      ]
    });

    const receiptsTable = `
      <div class="corp-print-section-title">${isEn ? `1. Company Custody Advances Received (${state.year})` : `1. سجل دفعات العهدة المستلمة من الشركة (${state.year})`}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">#</th>
            <th style="width: 14%; text-align: center;">${isEn ? 'Receipt Date' : 'تاريخ الاستلام'}</th>
            <th style="width: 13%; text-align: center;">${isEn ? 'Month' : 'الشهر'}</th>
            <th style="width: 18%; text-align: ${numAlign};">${isEn ? 'Amount Received' : 'المبلغ المستلم'}</th>
            <th style="width: 18%; text-align: center;">${isEn ? 'Cheque / Voucher Ref' : 'رقم السند / الشيك'}</th>
            <th style="width: 32%; text-align: ${txtAlign};">${isEn ? 'Description / Notes' : 'البيان / الملاحظات'}</th>
          </tr>
        </thead>
        <tbody>
          ${yRecList.length === 0
            ? `<tr><td colspan="6" style="text-align: center; padding: 12px;" class="corp-text-muted">${isEn ? `No custody advances recorded in ${state.year}.` : `لا توجد دفعات عهدة مسجلة في سنة ${state.year}.`}</td></tr>`
            : yRecList.map((r, i) => {
                const { m } = parseDateParts(r.date);
                return `
                  <tr>
                    <td style="text-align: center; font-weight: 700;">${i + 1}</td>
                    <td style="text-align: center; font-weight: 700;">${escapeHtml(r.date)}</td>
                    <td style="text-align: center;">${escapeHtml(isEn ? ENGLISH_MONTHS[m] : ARABIC_MONTHS[m])}</td>
                    <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(r.amount)} ${curr}</td>
                    <td style="text-align: center;">${escapeHtml(r.ref ? (isEn ? translateFinancialTextToEnglish(r.ref) : r.ref) : '-')}</td>
                    <td style="text-align: ${txtAlign};">${escapeHtml(r.note ? (isEn ? translateFinancialTextToEnglish(r.note) : r.note) : '-')}</td>
                  </tr>
                `;
              }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align: ${txtAlign};">${isEn ? 'Total Custody Received' : 'إجمالي المستلم من الشركة'}</td>
            <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(yearReceived)} ${curr}</td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    `;

    const settlementsTable = `
      <div class="corp-print-section-title">${isEn ? `2. Official Invoice Settlement Batches Submitted to Company (${state.year})` : `2. سجل كشوف الفواتير المسلمة للشركة لتسوية العهدة (${state.year})`}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">#</th>
            <th style="width: 14%; text-align: center;">${isEn ? 'Submission Date' : 'تاريخ التسليم'}</th>
            <th style="width: 19%; text-align: ${txtAlign};">${isEn ? 'Covered Period' : 'الفترة / الشهر'}</th>
            <th style="width: 18%; text-align: ${numAlign};">${isEn ? 'Settled Amount' : 'المبلغ المسوى'}</th>
            <th style="width: 16%; text-align: center;">${isEn ? 'Batch Ref' : 'رقم كشف التصفية'}</th>
            <th style="width: 28%; text-align: ${txtAlign};">${isEn ? 'Description / Notes' : 'البيان / الملاحظات'}</th>
          </tr>
        </thead>
        <tbody>
          ${ySetList.length === 0
            ? `<tr><td colspan="6" style="text-align: center; padding: 12px;" class="corp-text-muted">${isEn ? `No invoice settlement batches recorded in ${state.year}.` : `لا توجد كشوف تصفية مسجلة في سنة ${state.year}.`}</td></tr>`
            : ySetList.map((s, i) => `
                <tr>
                  <td style="text-align: center; font-weight: 700;">${i + 1}</td>
                  <td style="text-align: center; font-weight: 700;">${escapeHtml(s.date)}</td>
                  <td style="text-align: ${txtAlign}; font-weight: 700;">${escapeHtml(s.period ? (isEn ? translateFinancialTextToEnglish(s.period) : s.period) : '-')}</td>
                  <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(s.amount)} ${curr}</td>
                  <td style="text-align: center;">${escapeHtml(s.ref ? (isEn ? translateFinancialTextToEnglish(s.ref) : s.ref) : '-')}</td>
                  <td style="text-align: ${txtAlign};">${escapeHtml(s.note ? (isEn ? translateFinancialTextToEnglish(s.note) : s.note) : '-')}</td>
                </tr>
              `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align: ${txtAlign};">${isEn ? 'Total Invoice Batches Settled' : 'إجمالي الفواتير المسلمة لتسوية العهدة'}</td>
            <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(yearSettled)} ${curr}</td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    `;

    const driversCustodyTable = `
      <div class="corp-print-section-title">${isEn ? `3. Active Personnel Custody Standing (${ENGLISH_MONTHS[state.month]} ${state.year})` : `3. موقف تصفية عُهد السائقين والموظفين (شهر ${ARABIC_MONTHS[state.month]} ${state.year})`}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">#</th>
            <th style="width: 25%; text-align: ${txtAlign};">${isEn ? 'Recipient Name' : 'اسم السائق / الموظف'}</th>
            <th style="width: 10%; text-align: center;">${isEn ? 'Role' : 'الفئة'}</th>
            <th style="width: 14%; text-align: ${numAlign};">${isEn ? 'Advances' : 'السُلف المستلمة'}</th>
            <th style="width: 14%; text-align: ${numAlign};">${isEn ? 'Invoices' : 'الفواتير المقدمة'}</th>
            <th style="width: 14%; text-align: ${numAlign};">${isEn ? 'Returned Cash' : 'كاش مرتجع'}</th>
            <th style="width: 18%; text-align: center;">${isEn ? 'Net Standing' : 'الموقف الصافي'}</th>
          </tr>
        </thead>
        <tbody>
          ${driverSummaryList.length === 0
            ? `<tr><td colspan="7" style="text-align: center; padding: 12px;" class="corp-text-muted">${isEn ? 'No driver custody movements for this month.' : 'لا توجد حركات عهدة للسائقين في هذا الشهر.'}</td></tr>`
            : driverSummaryList.map((item, i) => {
                const pName = getPersonPrintDisplayName(item.person, isEn);
                const st = formatSettlementStatusForPrint(item.cash, item.invoice, item.returnedCash, isEn);
                return `
                  <tr>
                    <td style="text-align: center; font-weight: 700;">${i + 1}</td>
                    <td style="text-align: ${txtAlign}; font-weight: 700;">${escapeHtml(pName)} <small class="corp-text-muted">(#${item.person.num})</small></td>
                    <td style="text-align: center;">${item.person.role === 'staff' ? (isEn ? 'Staff' : 'ستاف') : (isEn ? 'Driver' : 'سائق')}</td>
                    <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(item.cash)} ${curr}</td>
                    <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(item.invoice)} ${curr}</td>
                    <td class="corp-num" style="text-align: ${numAlign};">${formatNumber(item.returnedCash)} ${curr}</td>
                    <td style="text-align: center;" class="${st.cls}">${escapeHtml(st.text)}</td>
                  </tr>
                `;
              }).join('')}
        </tbody>
      </table>
    `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Pending Company Custody Balance in Words:' : 'رصيد عهدة الشركة المعلق كتابة بالحروف:',
      tafqeetAmount: Math.abs(companyBalance)
    });

    return `<div class="corp-print-sheet" dir="${dir}">${headerHtml}${receiptsTable}${settlementsTable}${driversCustodyTable}${footerHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // 8. TAB 8: TREASURY / SAFE TRANSACTIONS STATEMENT
  // --------------------------------------------------------------------------
  if (reportType === 'safe') {
    const isYearScope = !!state.safeShowYear;
    const targetM = state.safeMonth || state.month;
    const fin = getSafeTabFinancials(state.year, targetM, isYearScope);
    const isDescSafe = options.sortOrder === 'desc';
    const withdrawals = [...(fin.withdrawalsList || [])].sort((a, b) =>
      isDescSafe ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || '')
    );
    const invoices = [...(fin.allPeriodInvoicesList || fin.periodInvoicesList || [])].sort((a, b) =>
      isDescSafe ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || '')
    );

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: meta.title,
      voucherNo: meta.voucherNo,
      periodText: meta.periodText,
      kpis: [
        { label: isEn ? 'Prior Opening Balance' : 'رصيد افتتاحي مرحّل', value: `${fin.priorOpeningBalance > 0 ? '+' : ''}${formatNumber(fin.priorOpeningBalance)} ${curr}`, colorClass: 'corp-text-muted' },
        { label: isEn ? 'Period Withdrawals' : 'سحوبات الفترة من الخزنة', value: `${formatNumber(fin.periodWithdrawn)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Period Invoices Settled' : 'فواتير الفترة المسلمة', value: `${formatNumber(fin.periodInvoices)} ${curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Cumulative Net Balance' : 'الصافي التراكمي الشامل', value: `${fin.cumulativeNet > 0 ? '+' : ''}${formatNumber(fin.cumulativeNet)} ${curr}`, colorClass: Math.abs(fin.cumulativeNet) < 0.001 ? 'corp-text-green' : (fin.cumulativeNet > 0 ? 'corp-text-amber' : 'corp-text-blue') }
      ]
    });

    const withdrawalsTable = `
      <div class="corp-print-section-title">${isEn ? `1. Daily Cash Withdrawals from Treasury (${meta.periodText})` : `1. سجل السحوبات اليومية من الخزنة (${meta.periodText})`}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">#</th>
            <th style="width: 13%; text-align: center;">${isEn ? 'Date' : 'التاريخ'}</th>
            <th style="width: 11%; text-align: center;">${isEn ? 'Day' : 'اليوم'}</th>
            <th style="width: 16%; text-align: ${numAlign};">${isEn ? 'Withdrawn Amount' : 'المبلغ المسحوب'}</th>
            <th style="width: 55%; text-align: ${txtAlign};">${isEn ? 'Disbursement Allocation & Recipients' : 'توزيع المبلغ والمستلمون'}</th>
          </tr>
        </thead>
        <tbody>
          ${withdrawals.length === 0
            ? `<tr><td colspan="5" style="text-align: center; padding: 14px;" class="corp-text-muted">${isEn ? 'No treasury withdrawals recorded for this period.' : 'لا توجد سحوبات مسجلة من الخزنة في هذه الفترة.'}</td></tr>`
            : withdrawals.map((w, idx) => {
                const { y, m, d } = parseDateParts(w.date);
                const dayName = isEn ? getEnglishDayName(y, m, d) : getArabicDayName(y, m, d);
                const parts = [];
                if (w.distributed > 0) parts.push(isEn ? `Disbursed: ${formatNumber(w.distributed)} QAR` : `موزع سُلف: ${formatNumber(w.distributed)} ر.ق`);
                if (w.extraAmount > 0) parts.push(isEn ? `Extra: ${formatNumber(w.extraAmount)} QAR` : `مصروف جانبي: ${formatNumber(w.extraAmount)} ر.ق`);
                if (w.returnedCashTotal > 0) parts.push(isEn ? `Returned: ${formatNumber(w.returnedCashTotal)} QAR` : `كاش مرتجع: ${formatNumber(w.returnedCashTotal)} ر.ق`);
                if (Math.abs(w.remaining) > 0.001) parts.push(isEn ? `Variance: ${w.remaining > 0 ? '+' : ''}${formatNumber(w.remaining)} QAR` : `الفرق: ${w.remaining > 0 ? '+' : ''}${formatNumber(w.remaining)} ر.ق`);

                // Build language-aware recipients list from state.data.entries[w.date]
                const dayEntries = (state.data.entries && state.data.entries[w.date]) || {};
                const recList = [];
                for (const [pid, entry] of Object.entries(dayEntries)) {
                  const cv = Number(entry && entry.cash) || 0;
                  if (cv > 0) {
                    const pObj = state.data.people.find(px => px.id === pid);
                    const nm = pObj ? getPersonPrintDisplayName(pObj, isEn) : (isEn ? 'Recipient' : 'شخص');
                    recList.push(`${nm} (${formatNumber(cv)})`);
                  }
                }
                const sep = isEn ? ', ' : '، ';
                return `
                  <tr>
                    <td style="text-align: center; font-weight: 700;">${idx + 1}</td>
                    <td style="text-align: center; font-weight: 700;">${escapeHtml(w.date)}</td>
                    <td style="text-align: center;">${escapeHtml(dayName)}</td>
                    <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(w.amount)} ${curr}</td>
                    <td style="text-align: ${txtAlign}; font-size: 8pt;">
                      <div><strong>${escapeHtml(parts.join(' | ') || (isEn ? 'Not Distributed' : 'لم يوزع'))}</strong></div>
                      ${recList.length > 0 ? `<div class="corp-text-muted" style="margin-top: 2px;">${isEn ? 'Recipients:' : 'المستلمون:'} ${escapeHtml(recList.join(sep))}</div>` : ''}
                    </td>
                  </tr>
                `;
              }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align: ${txtAlign};">${isEn ? 'Total Period Withdrawals' : 'إجمالي السحوبات للفترة'}</td>
            <td class="corp-num corp-text-green" style="text-align: ${numAlign};">${formatNumber(fin.periodWithdrawn)} ${curr}</td>
            <td>${isEn ? `Cumulative Historical Withdrawals: ${formatNumber(fin.cumulativeWithdrawn)} QAR` : `إجمالي السحوبات التراكمية: ${formatNumber(fin.cumulativeWithdrawn)} ر.ق`}</td>
          </tr>
        </tfoot>
      </table>
    `;

    const invoicesTable = `
      <div class="corp-print-section-title">${isEn ? `2. Invoices Submitted to Treasury (${meta.periodText})` : `2. سجل الفواتير المسلّمة للخزنة (${meta.periodText})`}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">#</th>
            <th style="width: 14%; text-align: center;">${isEn ? 'Date' : 'التاريخ'}</th>
            <th style="width: 18%; text-align: ${numAlign};">${isEn ? 'Invoice Amount' : 'مبلغ الفاتورة'}</th>
            <th style="width: 21%; text-align: center;">${isEn ? 'Reference / Batch' : 'رقم الفاتورة / المرجع'}</th>
            <th style="width: 42%; text-align: ${txtAlign};">${isEn ? 'Description / Notes' : 'البيان / الملاحظات'}</th>
          </tr>
        </thead>
        <tbody>
          ${invoices.length === 0
            ? `<tr><td colspan="5" style="text-align: center; padding: 14px;" class="corp-text-muted">${isEn ? 'No treasury invoices recorded for this period.' : 'لم يتم تسجيل فواتير مسلمة للخزنة في هذه الفترة.'}</td></tr>`
            : invoices.map((inv, idx) => {
                const isRev = inv.status === 'reversed';
                const refTxt = inv.ref ? (isEn ? translateFinancialTextToEnglish(inv.ref) : inv.ref) : '-';
                let noteTxt = inv.note ? (isEn ? translateFinancialTextToEnglish(inv.note) : inv.note) : '-';
                if (isRev) {
                  const revReason = inv.reversalReason ? (isEn ? translateFinancialTextToEnglish(inv.reversalReason) : inv.reversalReason) : '';
                  noteTxt += isEn
                    ? ` [REVERSED: ${revReason}]`
                    : ` [معكوسة: ${revReason}]`;
                }
                return `
                  <tr>
                    <td style="text-align: center; font-weight: 700;">${idx + 1}</td>
                    <td style="text-align: center; font-weight: 700;">${escapeHtml(inv.date)}</td>
                    <td class="corp-num ${isRev ? 'corp-text-red' : 'corp-text-purple'}" style="text-align: ${numAlign};">
                      ${isRev ? `<del>${formatNumber(inv.amount)} ${curr}</del> (${isEn ? 'Reversed' : 'معكوسة'})` : `${formatNumber(inv.amount)} ${curr}`}
                    </td>
                    <td style="text-align: center;">${escapeHtml(refTxt)}</td>
                    <td style="text-align: ${txtAlign};">${escapeHtml(noteTxt)}</td>
                  </tr>
                `;
              }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2" style="text-align: ${txtAlign};">${isEn ? 'Total Active Invoices Settled' : 'إجمالي الفواتير المعتمدة المسلمة'}</td>
            <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(fin.periodInvoices)} ${curr}</td>
            <td colspan="2">${isEn ? `Cumulative Historical Invoices: ${formatNumber(fin.cumulativeInvoices)} QAR` : `إجمالي الفواتير التراكمية: ${formatNumber(fin.cumulativeInvoices)} ر.ق`}</td>
          </tr>
        </tfoot>
      </table>
    `;

    let statusCalloutText = '';
    if (Math.abs(fin.cumulativeNet) < 0.001) {
      statusCalloutText = isEn
        ? 'Reconciliation Summary: Account with Treasury is FULLY SETTLED (0.00 QAR). Submitted invoices cover 100% of cumulative cash withdrawals.'
        : 'ملخص المطابقة مع الخزنة: الحساب خالص ومصفى بالكامل (0.00 ر.ق). الفواتير المسلمة غطت كافة السحوبات بالكامل.';
    } else if (fin.cumulativeNet > 0) {
      statusCalloutText = isEn
        ? `Reconciliation Summary: Period Net = ${formatNumber(fin.periodNet)} QAR | Cumulative Pending Balance Owed to Treasury = ${formatNumber(fin.cumulativeNet)} QAR.`
        : `ملخص المطابقة مع الخزنة: صافي الفترة = ${formatNumber(fin.periodNet)} ر.ق | الصافي التراكمي المعلق بذمتنا لصالح الخزنة = ${formatNumber(fin.cumulativeNet)} ر.ق.`;
    } else {
      statusCalloutText = isEn
        ? `Reconciliation Summary: Period Net = ${formatNumber(fin.periodNet)} QAR | Cumulative Credit Due from Treasury = ${formatNumber(Math.abs(fin.cumulativeNet))} QAR.`
        : `ملخص المطابقة مع الخزنة: صافي الفترة = ${formatNumber(fin.periodNet)} ر.ق | رصيد فواتير زائد مستحق لنا لدى الخزنة = ${formatNumber(Math.abs(fin.cumulativeNet))} ر.ق.`;
    }

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Cumulative Net Treasury Balance in Words:' : 'الصافي التراكمي مع الخزنة كتابة بالحروف:',
      tafqeetAmount: Math.abs(fin.cumulativeNet)
    });

    return `
      <div class="corp-print-sheet" dir="${dir}">
        ${headerHtml}
        ${withdrawalsTable}
        ${invoicesTable}
        <div class="corp-summary-callout">${escapeHtml(statusCalloutText)}</div>
        ${footerHtml}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 9. MODAL 1: INDIVIDUAL PETTY CASH CUSTODY & SETTLEMENT VOUCHER
  // --------------------------------------------------------------------------
  if (reportType === 'voucher') {
    const v = getVoucherComputedData(state.voucherPersonId || state.selectedPersonId, isEn);
    if (!v) {
      return `<div class="corp-print-sheet" dir="${dir}"><p>${isEn ? 'No recipient selected.' : 'لم يتم اختيار مستلم.'}</p></div>`;
    }

    const pNum = String(v.person.num || 0).padStart(3, '0');
    const voucherRef = `VCH-${state.selectedDate.replace(/-/g, '')}-${pNum}`;

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: isEn ? 'PETTY CASH CUSTODY & SETTLEMENT VOUCHER' : 'سند عُهدة نقدية وتصفية فواتير (PETTY CASH VOUCHER)',
      voucherNo: voucherRef,
      periodText: `${v.scopeLabel} | ${isEn ? 'Issued:' : 'إصدار:'} ${state.selectedDate}`,
      kpis: [
        { label: isEn ? 'Total Cash Received' : 'إجمالي المبالغ المستلمة', value: `${formatNumber(v.totalCash)} ${v.curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Total Invoices Submitted' : 'إجمالي الفواتير المقدمة', value: `${formatNumber(v.totalInv)} ${v.curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Returned Cash in Hand' : 'الكاش المرتجع باليد', value: `${formatNumber(v.totalRet)} ${v.curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Net Custody Balance' : 'الصافي / المتبقي بالعهدة', value: `${formatNumber(v.diff)} ${v.curr}`, colorClass: Math.abs(v.diff) < 0.001 ? 'corp-text-green' : (v.diff > 0 ? 'corp-text-amber' : 'corp-text-blue') }
      ]
    });

    const kvTableHtml = `
      <table class="corp-voucher-kv-table">
        <tr>
          <th style="text-align: ${txtAlign};">${isEn ? 'Recipient Name:' : 'اسم المستلم:'}</th>
          <td style="text-align: ${txtAlign};">${escapeHtml(v.dispName)}</td>
          <th style="text-align: ${txtAlign};">${isEn ? 'Category / ID:' : 'الفئة / الرقم:'}</th>
          <td style="text-align: ${txtAlign};">${escapeHtml(v.roleText)}</td>
        </tr>
        <tr>
          <th style="text-align: ${txtAlign};">${isEn ? 'Vehicle / Department:' : 'رقم السيارة / القسم:'}</th>
          <td style="text-align: ${txtAlign};">${escapeHtml(v.metaText)}</td>
          <th style="text-align: ${txtAlign};">${isEn ? 'Accounting Period:' : 'الفترة المحاسبية:'}</th>
          <td style="text-align: ${txtAlign};">${escapeHtml(v.scopeLabel)}</td>
        </tr>
        <tr>
          <th style="text-align: ${txtAlign};">${isEn ? 'Total Cash Received:' : 'إجمالي المبالغ المستلمة:'}</th>
          <td class="corp-num corp-text-green" style="text-align: ${txtAlign};">${formatNumber(v.totalCash)} ${v.curr}</td>
          <th style="text-align: ${txtAlign};">${isEn ? 'Total Approved Invoices:' : 'إجمالي الفواتير المقدمة:'}</th>
          <td class="corp-num corp-text-purple" style="text-align: ${txtAlign};">${formatNumber(v.totalInv)} ${v.curr}</td>
        </tr>
        <tr>
          <th style="text-align: ${txtAlign};">${isEn ? 'Total Returned Cash:' : 'إجمالي الكاش المرتجع باليد:'}</th>
          <td class="corp-num corp-text-blue" style="text-align: ${txtAlign};">${formatNumber(v.totalRet)} ${v.curr}</td>
          <th style="text-align: ${txtAlign};">${isEn ? 'Net Settlement Status:' : 'صافي موقف التصفية:'}</th>
          <td style="text-align: ${txtAlign};">${escapeHtml(v.netStatusText)}</td>
        </tr>
      </table>
      <div class="corp-summary-callout">
        ${isEn
          ? `Acknowledgment: I, ${escapeHtml(v.dispName)}, confirm the accuracy of the above petty cash advances received and invoices submitted for ${escapeHtml(v.scopeLabel)}.`
          : `إقرار استلام ومطابقة: أقر أنا المستلم (${escapeHtml(v.dispName)}) بصحة إجمالي المبالغ النقدية المستلمة والفواتير المقدمة الموضحة أعلاه عن ${escapeHtml(v.scopeLabel)}.`}
      </div>
    `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Total Cash Received in Words:' : 'إجمالي المبالغ المستلمة كتابة بالحروف:',
      tafqeetAmount: v.totalCash,
      sig1: isEn ? `Recipient Signature (${v.dispName})` : `توقيع المستلم (${v.dispName})`,
      sig2: isEn ? 'Petty Cash Custodian' : 'مسؤول العهدة والحركة (Petty Cash)',
      sig3: isEn ? 'Accountant / Management Approval' : 'اعتماد المحاسب / الإدارة المالية'
    });

    return `<div class="corp-print-sheet" dir="${dir}">${headerHtml}${kvTableHtml}${footerHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // 10. MODAL 2: REPLENISHMENT & EXPENSE CLASSIFICATION STATEMENT
  // --------------------------------------------------------------------------
  if (reportType === 'replenishment') {
    const rep = getReplenishmentComputedData(isEn);
    const voucherRef = `REP-${state.year}${String(state.month).padStart(2, '0')}-001`;

    const headerHtml = buildCorporateHeaderHtml({
      isEn,
      docTitle: isEn ? 'PETTY CASH SETTLEMENT & REPLENISHMENT REQUEST' : 'كشف تسوية وطلب استعاضة صندوق العهدة النقدية',
      voucherNo: voucherRef,
      periodText: `${rep.periodLabel} | ${isEn ? 'Issued:' : 'إصدار:'} ${state.selectedDate}`,
      kpis: [
        { label: isEn ? 'Total Custody Received' : 'إجمالي العهدة المستلمة', value: `${formatNumber(rep.monthReceived)} ${rep.curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Total Disbursed to Personnel' : 'إجمالي المنصرف للسائقين', value: `${formatNumber(rep.monthDistributed)} ${rep.curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Total Invoices for Replenishment' : 'إجمالي الفواتير للاستعاضة', value: `${formatNumber(rep.monthInvoices)} ${rep.curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Remaining Cash in Safe' : 'الكاش المتبقي بالخزنة', value: `${formatNumber(rep.cashInHand)} ${rep.curr}`, colorClass: rep.cashInHand >= 0 ? 'corp-text-green' : 'corp-text-red' }
      ]
    });

    const catTableHtml = `
      <div class="corp-print-section-title">${isEn ? 'Expense Categories & Submitted Invoices Classification' : 'ملخص تصنيف بنود المصروفات والفواتير المقدمة للاستعاضة'}</div>
      <table class="corp-print-table">
        <thead>
          <tr>
            <th style="width: 8%; text-align: center;">#</th>
            <th style="width: 52%; text-align: ${txtAlign};">${isEn ? 'Expense Category / Classification' : 'البند / نوع المصروف'}</th>
            <th style="width: 24%; text-align: ${numAlign};">${isEn ? 'Submitted Invoices Value' : 'قيمة الفواتير المقدمة'}</th>
            <th style="width: 16%; text-align: center;">${isEn ? '% Share' : 'النسبة من الإجمالي'}</th>
          </tr>
        </thead>
        <tbody>
          ${rep.categories.map((cat, idx) => `
            <tr>
              <td style="text-align: center; font-weight: 700;">${idx + 1}</td>
              <td style="text-align: ${txtAlign}; font-weight: 700;">${escapeHtml(cat.label)}</td>
              <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(cat.amount)} ${rep.curr}</td>
              <td class="corp-num" style="text-align: center; font-weight: 700;">${cat.pct}%</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2" style="text-align: ${txtAlign};">${isEn ? 'TOTAL INVOICES REQUESTED FOR REPLENISHMENT' : 'إجمالي الفواتير المطلوب استعاضتها من الإدارة المالية'}</td>
            <td class="corp-num corp-text-purple" style="text-align: ${numAlign};">${formatNumber(rep.monthInvoices)} ${rep.curr}</td>
            <td style="text-align: center;">100%</td>
          </tr>
        </tfoot>
      </table>
    `;

    const footerHtml = buildCorporateFooterHtml({
      isEn,
      tafqeetLabel: isEn ? 'Total Replenishment Requested in Words:' : 'إجمالي مبلغ الاستعاضة المطلوب كتابة بالحروف:',
      tafqeetAmount: rep.monthInvoices,
      sig1: isEn ? 'Petty Cash Custodian' : 'مسؤول العهدة والصندوق',
      sig2: isEn ? 'Internal Auditor / Accountant' : 'مراجع الحسابات',
      sig3: isEn ? 'Financial Management / GM Approval' : 'اعتماد الإدارة المالية / المدير العام'
    });

    return `<div class="corp-print-sheet" dir="${dir}">${headerHtml}${catTableHtml}${footerHtml}</div>`;
  }

  // --------------------------------------------------------------------------
  // 11. EXECUTIVE FINANCIAL ANALYTICS & CHARTS REPORT
  // --------------------------------------------------------------------------
  if (reportType === 'insights' && typeof buildInsightsPrintDocumentHtml === 'function') {
    return buildInsightsPrintDocumentHtml(state.data, state.year, isEn, buildCorporateHeaderHtml, buildCorporateFooterHtml);
  }

  return '';
}

function executeCorporateMountPrint(reportType, lang = 'ar', options = {}) {
  if (typeof document === 'undefined') return;
  const isEn = lang === 'en';
  const orientation = options.orientation || getTabReportMeta(reportType, isEn).defaultOrientation || 'portrait';
  const scale = options.scale || 'normal';
  const showKpis = options.showKpis !== false;
  const showTafqeet = options.showTafqeet !== false;
  const showSignatures = options.showSignatures !== false;

  const subEl = document.getElementById('printHeaderSubtitle');
  const dateEl = document.getElementById('printHeaderDate');
  const meta = getTabReportMeta(reportType, isEn);
  if (subEl) subEl.textContent = meta.subtitle;
  if (dateEl) {
    const todayStr = getLocalTodayDateKey();
    dateEl.textContent = isEn ? `Print Date: ${todayStr}` : `تاريخ الطباعة: ${todayStr}`;
  }

  // Tab 3 (Dispatch) uses its native corporate layout directly so inline custom edits & signature lines match 1:1
  if (reportType === 'dispatch') {
    const origDispatchLang = state.dispatchLang;
    state.dispatchLang = isEn ? 'en' : 'ar';
    renderDispatchTab();

    const classes = [
      'printing-dispatch',
      isEn ? 'printing-lang-en' : 'printing-lang-ar',
      orientation === 'landscape' ? 'printing-landscape' : 'printing-portrait'
    ];
    if (scale === 'compact') classes.push('print-scale-compact');
    if (scale === 'large') classes.push('print-scale-large');
    if (!showKpis) classes.push('hide-print-kpis');
    if (!showTafqeet) classes.push('hide-print-tafqeet');
    if (!showSignatures) classes.push('hide-print-signatures');

    document.body.classList.remove(
      'printing-corporate-sheet', 'printing-tanker', 'printing-voucher',
      'printing-landscape', 'printing-portrait', 'printing-lang-en', 'printing-lang-ar',
      'print-scale-compact', 'print-scale-large', 'hide-print-kpis', 'hide-print-tafqeet', 'hide-print-signatures'
    );
    document.body.classList.add(...classes);

    let cleaned = false;
    const cleanupDispatch = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove(...classes);
      state.dispatchLang = origDispatchLang;
      renderDispatchTab();
      if (typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('afterprint', cleanupDispatch);
      }
    };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('afterprint', cleanupDispatch);
    }
    window.print();
    setTimeout(cleanupDispatch, 1500);
    return;
  }

  // All other tabs (1, 2, 4, 5, 6, 7, 8) + Voucher + Replenishment render into #corporatePrintMount
  const mount = document.getElementById('corporatePrintMount');
  if (!mount) return;
  mount.innerHTML = buildCorporatePrintDocumentHtml(reportType, isEn ? 'en' : 'ar', options);

  const classes = [
    'printing-corporate-sheet',
    isEn ? 'printing-lang-en' : 'printing-lang-ar',
    orientation === 'landscape' ? 'printing-landscape' : 'printing-portrait'
  ];
  if (scale === 'compact') classes.push('print-scale-compact');
  if (scale === 'large') classes.push('print-scale-large');
  if (!showKpis) classes.push('hide-print-kpis');
  if (!showTafqeet) classes.push('hide-print-tafqeet');
  if (!showSignatures) classes.push('hide-print-signatures');

  document.body.classList.remove(
    'printing-dispatch', 'printing-tanker', 'printing-voucher',
    'printing-landscape', 'printing-portrait', 'printing-lang-en', 'printing-lang-ar',
    'print-scale-compact', 'print-scale-large', 'hide-print-kpis', 'hide-print-tafqeet', 'hide-print-signatures'
  );
  document.body.classList.add(...classes);

  let cleaned = false;
  const cleanupMount = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove(...classes);
    mount.innerHTML = '';
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('afterprint', cleanupMount);
    }
  };
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('afterprint', cleanupMount);
  }
  window.print();
  setTimeout(cleanupMount, 1500);
}

function openUniversalPrintModal(targetTab) {
  if (typeof document === 'undefined') return;
  const tabId = (typeof targetTab === 'string' && targetTab) ? targetTab : (state.activeTab || 'daily');

  // Tab 9 has its own rich custom print modal
  if (tabId === 'tanker') {
    openTankerPrintModal();
    return;
  }

  state.universalPrintTargetTab = tabId;
  const modal = document.getElementById('universalPrintModal');
  if (!modal) {
    printReportWithHeader(state.printLang || 'ar');
    return;
  }

  const meta = getTabReportMeta(tabId, false);
  const badgeEl = document.getElementById('universalPrintReportBadge');
  if (badgeEl) {
    badgeEl.textContent = meta.badgeAr;
  }

  // Pre-select chronological sort order (default: ascending 1 -> 30)
  const defaultSort = state.printSortOrder || 'asc';
  const radSortAsc = document.querySelector('input[name="univPrintSortOrder"][value="asc"]');
  const radSortDesc = document.querySelector('input[name="univPrintSortOrder"][value="desc"]');
  if (radSortAsc && radSortDesc) {
    radSortAsc.checked = defaultSort !== 'desc';
    radSortDesc.checked = defaultSort === 'desc';
  }
  const sortOrderRow = document.getElementById('univSortOrderRow');
  if (sortOrderRow) {
    sortOrderRow.classList.toggle('hidden', !['person', 'custody', 'safe'].includes(tabId));
  }

  // Pre-select default language (uses Tab 3's active language when on dispatch, otherwise remembered state.printLang)
  const defaultLang = tabId === 'dispatch' ? (state.dispatchLang || 'ar') : (state.printLang || 'ar');
  const radAr = document.querySelector('input[name="univPrintLang"][value="ar"]');
  const radEn = document.querySelector('input[name="univPrintLang"][value="en"]');
  if (radAr && radEn) {
    radAr.checked = defaultLang !== 'en';
    radEn.checked = defaultLang === 'en';
  }

  // Pre-select recommended page orientation for this report
  const recOrientation = meta.defaultOrientation || 'portrait';
  const radPort = document.querySelector('input[name="univPrintOrientation"][value="portrait"]');
  const radLand = document.querySelector('input[name="univPrintOrientation"][value="landscape"]');
  if (radPort && radLand) {
    radPort.checked = recOrientation !== 'landscape';
    radLand.checked = recOrientation === 'landscape';
  }

  // Show daily scope options only when printing Tab 1 (Daily)
  const dailyScopeSec = document.getElementById('univDailyScopeSection');
  if (dailyScopeSec) {
    dailyScopeSec.classList.toggle('hidden', tabId !== 'daily');
  }

  modal.classList.remove('hidden');
  modal.classList.add('active');
}

function closeUniversalPrintModal() {
  if (typeof document === 'undefined') return;
  const modal = document.getElementById('universalPrintModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('active');
  }
}

function executeUniversalPrint() {
  const tabId = state.universalPrintTargetTab || state.activeTab || 'daily';
  const lang = document.querySelector('input[name="univPrintLang"]:checked')?.value || 'ar';
  const orientation = document.querySelector('input[name="univPrintOrientation"]:checked')?.value || getTabReportMeta(tabId, lang === 'en').defaultOrientation;
  const sortOrder = document.querySelector('input[name="univPrintSortOrder"]:checked')?.value || 'asc';
  const scale = document.querySelector('input[name="univPrintScale"]:checked')?.value || 'normal';
  const dailyScope = document.querySelector('input[name="univDailyScope"]:checked')?.value || 'active';
  const showKpis = document.getElementById('chkUnivPrintKpis')?.checked ?? true;
  const showTafqeet = document.getElementById('chkUnivPrintTafqeet')?.checked ?? true;
  const showSignatures = document.getElementById('chkUnivPrintSignatures')?.checked ?? true;

  state.printLang = lang;
  state.printSortOrder = sortOrder;
  closeUniversalPrintModal();

  executeCorporateMountPrint(tabId, lang, {
    orientation,
    sortOrder,
    scale,
    dailyScope,
    showKpis,
    showTafqeet,
    showSignatures
  });
}

function printReportWithHeader(forcedLang, forcedOptions = {}) {
  const tabId = state.activeTab || 'daily';
  if (tabId === 'tanker' && typeof forcedLang !== 'string') {
    openTankerPrintModal();
    return;
  }
  const lang = (forcedLang === 'en' || forcedLang === 'ar')
    ? forcedLang
    : (tabId === 'dispatch' ? (state.dispatchLang || 'ar') : (state.printLang || 'ar'));
  executeCorporateMountPrint(tabId, lang, forcedOptions);
}

function printVoucherOnly(forcedLang) {
  const lang = (forcedLang === 'en' || forcedLang === 'ar') ? forcedLang : (state.voucherLang || 'ar');
  state.voucherLang = lang;
  renderVoucherModalContent();
  executeCorporateMountPrint('voucher', lang, {
    orientation: 'portrait',
    scale: 'normal',
    showKpis: true,
    showTafqeet: true,
    showSignatures: true
  });
}

  return {
    getTabReportMeta,
    buildCorporateHeaderHtml,
    buildCorporateFooterHtml,
    formatSettlementStatusForPrint,
    buildCorporatePrintDocumentHtml,
    executeCorporateMountPrint,
    openUniversalPrintModal,
    closeUniversalPrintModal,
    executeUniversalPrint,
    printReportWithHeader,
    printVoucherOnly
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = createPrintEngine;
}
