// ============================================================================
// js/insights-charts.js
// Pure-SVG Corporate Charts & Annual / Diesel / Expense Category Insights
// Zero external CDN dependencies — crisp on Retina, Dark Mode & A4 Print
// ============================================================================

(function (root) {
  function _classifyExpenseNote(noteText) {
    const t = String(noteText || '').toLowerCase();
    if (/بترول|وقود|ديزل|سولار|بنزين|fuel|diesel|petrol/.test(t)) return 'fuel';
    if (/صيان|تصليح|ورشة|ورش|قطع غيار|إطار|كفر|زيت|بطارية|maint|repair|workshop|spare/.test(t)) return 'maintenance';
    if (/مشتريات|مواد|كهرباء|كابل|مواسير|عدة|أدوات|حديد|purchase|material|cable|tools/.test(t)) return 'purchases';
    if (/نثريات|ضياف|شاي|قهوة|ماء|مكتب|نظافة|قرطاسية|petty|office|hospit/.test(t)) return 'petty';
    return 'other';
  }

  function computeAnnualChartsData(data, year) {
    const y = Number(year) || new Date().getFullYear();
    const prefix = `${y}-`;

    const monthBuckets = [];
    for (let m = 1; m <= 12; m++) {
      monthBuckets.push({
        m,
        arName: ARABIC_MONTHS[m] || String(m),
        enName: (ENGLISH_MONTHS[m] || String(m)).slice(0, 3),
        recCents: 0,
        distCents: 0,
        invCents: 0
      });
    }

    // Daily receipts per month
    for (const [dk, amt] of Object.entries((data && data.dailyReceipts) || {})) {
      if (!dk.startsWith(prefix)) continue;
      const m = parseInt(dk.slice(5, 7), 10);
      if (m >= 1 && m <= 12) monthBuckets[m - 1].recCents += toCents(amt);
    }

    // NOTE: Monthly "distributed" intentionally counts ONLY cash handed to people,
    // exactly matching Tab 5 KPI "توتال الموزع على الأشخاص" (daily extras appear in the categories breakdown).

    // Entries per month + expense category totals (by invoices; fallback to cash if invoices=0)
    const catMeta = {
      fuel: { arLabel: 'وقود وبترول وديزل', enLabel: 'Fuel, Petrol & Diesel', color: '#0284c7', cents: 0 },
      maintenance: { arLabel: 'صيانة وقطع غيار', enLabel: 'Maintenance & Spares', color: '#d97706', cents: 0 },
      purchases: { arLabel: 'مشتريات ومواد مواقع', enLabel: 'Purchases & Materials', color: '#7c3aed', cents: 0 },
      petty: { arLabel: 'نثريات وضيافة مكتب', enLabel: 'Office Petty & Misc', color: '#059669', cents: 0 },
      other: { arLabel: 'مصروفات عامة أخرى', enLabel: 'Other General Expenses', color: '#475569', cents: 0 }
    };

    for (const [dk, dayObj] of Object.entries((data && data.entries) || {})) {
      if (!dk.startsWith(prefix) || !dayObj || typeof dayObj !== 'object') continue;
      const m = parseInt(dk.slice(5, 7), 10);
      if (m < 1 || m > 12) continue;

      for (const entry of Object.values(dayObj)) {
        if (!entry || typeof entry !== 'object') continue;
        const cC = toCents(entry.cash);
        const iC = toCents(entry.invoice);
        monthBuckets[m - 1].distCents += cC;
        monthBuckets[m - 1].invCents += iC;

        const spendCents = iC > 0 ? iC : cC;
        if (spendCents > 0) {
          const catKey = _classifyExpenseNote(entry.note);
          catMeta[catKey].cents += spendCents;
        }
      }
    }

    // Add dailyExtras to petty category
    for (const [dk, ex] of Object.entries((data && data.dailyExtras) || {})) {
      if (!dk.startsWith(prefix) || !ex) continue;
      const exC = toCents(ex.amount);
      if (exC > 0) {
        const catKey = _classifyExpenseNote(ex.note || 'نثريات');
        catMeta[catKey].cents += exC;
      }
    }

    let yearRecC = 0;
    let yearDistC = 0;
    let yearInvC = 0;
    let peakMonth = null;

    const months = monthBuckets.map(b => {
      yearRecC += b.recCents;
      yearDistC += b.distCents;
      yearInvC += b.invCents;
      const obj = {
        m: b.m,
        arName: b.arName,
        enName: b.enName,
        received: fromCents(b.recCents),
        distributed: fromCents(b.distCents),
        invoices: fromCents(b.invCents)
      };
      if (!peakMonth || b.distCents > toCents(peakMonth.distributed)) {
        if (b.distCents > 0) peakMonth = obj;
      }
      return obj;
    });

    // Tanker Diesel Projects for selected year
    const allTanker = Array.isArray(data && data.tankerDeliveries) ? data.tankerDeliveries : [];
    const yearTanker = allTanker.filter(d => d && typeof d.date === 'string' && d.date.startsWith(prefix));
    const prjMap = new Map();
    let dieselTotalLiters = 0;
    let dieselTotalCents = 0;

    for (const d of yearTanker) {
      const pName = (d.project || 'غير محدد').trim() || 'غير محدد';
      const liters = Number(d.liters) || 0;
      const amtC = toCents(d.amount);
      dieselTotalLiters += liters;
      dieselTotalCents += amtC;
      const cur = prjMap.get(pName) || { project: pName, liters: 0, amtCents: 0, count: 0 };
      cur.liters += liters;
      cur.amtCents += amtC;
      cur.count += 1;
      prjMap.set(pName, cur);
    }

    const dieselProjects = Array.from(prjMap.values())
      .map(p => ({
        project: p.project,
        liters: Number(p.liters.toFixed(1)),
        amount: fromCents(p.amtCents),
        count: p.count,
        percentAmount: dieselTotalCents > 0 ? Number(((p.amtCents / dieselTotalCents) * 100).toFixed(1)) : 0,
        percentLiters: dieselTotalLiters > 0 ? Number(((p.liters / dieselTotalLiters) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    // Categories sorted descending
    const totalCatCents = Object.values(catMeta).reduce((s, c) => s + c.cents, 0);
    const categories = Object.entries(catMeta)
      .filter(([, c]) => c.cents > 0)
      .map(([key, c]) => ({
        key,
        arLabel: c.arLabel,
        enLabel: c.enLabel,
        color: c.color,
        amount: fromCents(c.cents),
        percent: totalCatCents > 0 ? Number(((c.cents / totalCatCents) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      year: y,
      months,
      yearTotalReceived: fromCents(yearRecC),
      yearTotalDistributed: fromCents(yearDistC),
      yearTotalInvoices: fromCents(yearInvC),
      peakMonth,
      dieselProjects,
      dieselTotalLiters: Number(dieselTotalLiters.toFixed(1)),
      dieselTotalAmount: fromCents(dieselTotalCents),
      categories,
      categoriesTotal: fromCents(totalCatCents)
    };
  }

  function _compactShortNum(val) {
    const trim = (s) => s.replace(/\.0$/, '');
    if (val >= 1000000) return trim((val / 1000000).toFixed(1)) + 'M';
    if (val >= 1000) return trim((val / 1000).toFixed(1)) + 'K';
    return String(Math.round(val));
  }

  function buildMonthlyBarChartSvg(stats, isEn = false) {
    const W = 760;
    const H = 230;
    const padL = 56;
    const padR = 16;
    const padT = 22;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxVal = Math.max(
      100,
      ...stats.months.map(m => Math.max(m.distributed, m.invoices))
    );
    // Clean round axis: pick a "nice" step so all 5 tick labels are exact (e.g. 0, 6K, 12K, 18K, 24K)
    const rawStep = maxVal / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const niceFactors = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    const stepFactor = niceFactors.find(f => f * mag >= rawStep) || 10;
    const niceMax = stepFactor * mag * 4;

    let gridLines = '';
    for (let i = 0; i <= 4; i++) {
      const ratio = i / 4;
      const y = padT + plotH - (ratio * plotH);
      const valLabel = _compactShortNum(niceMax * ratio);
      gridLines += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="chart-grid-line" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis-text">${valLabel}</text>
      `;
    }

    const groupW = plotW / 12;
    const barW = Math.min(18, Math.max(9, groupW * 0.34));
    let bars = '';

    stats.months.forEach((m, idx) => {
      const gx = padL + idx * groupW;
      const cx = gx + groupW / 2;

      const hDist = (m.distributed / niceMax) * plotH;
      const hInv = (m.invoices / niceMax) * plotH;
      const yDist = padT + plotH - hDist;
      const yInv = padT + plotH - hInv;

      const label = isEn ? m.enName : m.arName;
      const tipDist = `${label}: ${isEn ? 'Disbursed' : 'الموزع'} ${formatNumber(m.distributed)} ${isEn ? 'QAR' : 'ر.ق'}`;
      const tipInv = `${label}: ${isEn ? 'Invoices' : 'الفواتير'} ${formatNumber(m.invoices)} ${isEn ? 'QAR' : 'ر.ق'}`;

      bars += `
        <g>
          <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${yDist.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, hDist).toFixed(1)}" rx="3" class="chart-bar-cash">
            <title>${escapeHtml(tipDist)}</title>
          </rect>
          <rect x="${(cx + 1.5).toFixed(1)}" y="${yInv.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, hInv).toFixed(1)}" rx="3" class="chart-bar-inv">
            <title>${escapeHtml(tipInv)}</title>
          </rect>
          ${m.distributed > 0 ? `<text x="${cx.toFixed(1)}" y="${Math.max(12, Math.min(yDist, yInv) - 5).toFixed(1)}" text-anchor="middle" class="chart-val-top">${_compactShortNum(m.distributed)}</text>` : ''}
          <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" class="chart-month-text">${escapeHtml(label)}</text>
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 ${W} ${H}" class="insights-svg-chart" style="direction: ltr;" role="img" aria-label="${isEn ? 'Monthly Cash vs Invoices Comparison' : 'مقارنة الصرف والفواتير شهرياً'}">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function buildCategoriesDonutSvg(stats, isEn = false) {
    const size = 164;
    const r = 58;
    const cx = size / 2;
    const cy = size / 2;
    const circ = 2 * Math.PI * r;

    if (!stats.categories.length) {
      return `
        <svg viewBox="0 0 ${size} ${size}" class="insights-donut-svg" style="direction: ltr;" role="img" aria-label="Empty">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="22" />
          <text x="${cx}" y="${cy + 5}" text-anchor="middle" class="chart-donut-center">0</text>
        </svg>
      `;
    }

    let offset = 0;
    const slices = stats.categories.map(cat => {
      const len = (cat.percent / 100) * circ;
      const seg = `
        <circle
          cx="${cx}" cy="${cy}" r="${r}"
          fill="none"
          stroke="${cat.color}"
          stroke-width="24"
          stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})"
        >
          <title>${escapeHtml(isEn ? cat.enLabel : cat.arLabel)}: ${formatNumber(cat.amount)} (${cat.percent}%)</title>
        </circle>
      `;
      offset += len;
      return seg;
    }).join('');

    return `
      <svg viewBox="0 0 ${size} ${size}" class="insights-donut-svg" style="direction: ltr;" role="img" aria-label="${isEn ? 'Expense Categories' : 'بنود المصروفات'}">
        ${slices}
        <text x="${cx}" y="${cy - 2}" text-anchor="middle" class="chart-donut-center">${_compactShortNum(stats.categoriesTotal)}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" class="chart-donut-sub">${isEn ? 'QAR' : 'ر.ق'}</text>
      </svg>
    `;
  }

  function buildInsightsCardsHtml(stats, isEn = false) {
    const curr = isEn ? 'QAR' : 'ر.ق';
    const topProjects = stats.dieselProjects.slice(0, 6);

    const dieselHtml = topProjects.length === 0
      ? `<p class="insights-empty-note">${isEn ? `No diesel tanker deliveries recorded in ${stats.year}.` : `لا توجد توريدات سولار تانكر مسجلة في سنة ${stats.year}.`}</p>`
      : topProjects.map((p, idx) => {
          const projDisplay = isEn
            ? (typeof translateFinancialTextToEnglish === 'function' ? translateFinancialTextToEnglish(p.project) : p.project)
            : p.project;
          return `
          <div class="insights-bar-row">
            <div class="insights-bar-meta">
              <span class="insights-bar-name">${idx + 1}. ${escapeHtml(projDisplay)}</span>
              <span class="insights-bar-nums">
                <strong>${formatNumber(p.amount)} ${curr}</strong>
                <small>(${formatNumber(p.liters)} ${isEn ? 'L' : 'لتر'} • ${p.percentAmount}%)</small>
              </span>
            </div>
            <div class="insights-bar-track">
              <div class="insights-bar-fill" style="width: ${Math.max(4, Math.min(100, p.percentAmount))}%;"></div>
            </div>
          </div>
        `;
        }).join('');

    const catLegendHtml = stats.categories.length === 0
      ? `<p class="insights-empty-note">${isEn ? `No categorized expenses recorded in ${stats.year}.` : `لا توجد مصروفات مصنّفة مسجلة في سنة ${stats.year}.`}</p>`
      : stats.categories.map(cat => `
          <div class="insights-cat-row">
            <span class="insights-cat-dot" style="background: ${cat.color};"></span>
            <span class="insights-cat-name">${escapeHtml(isEn ? cat.enLabel : cat.arLabel)}</span>
            <span class="insights-cat-val">${formatNumber(cat.amount)} ${curr} <small>(${cat.percent}%)</small></span>
          </div>
        `).join('');

    const peakText = stats.peakMonth
      ? (isEn
          ? `Peak Month: ${ENGLISH_MONTHS[stats.peakMonth.m]} (${formatNumber(stats.peakMonth.distributed)} QAR)`
          : `أعلى شهر صرفاً: ${stats.peakMonth.arName} (${formatNumber(stats.peakMonth.distributed)} ر.ق)`)
      : (isEn ? 'No spending recorded yet' : 'لا توجد حركات صرف مسجلة بعد');

    return `
      <div class="insights-monthly-panel">
        <div class="insights-panel-head">
          <div>
            <h4>${isEn ? `Monthly Cash vs Invoices Comparison (${stats.year})` : `مقارنة الصرف النقدي والفواتير شهرياً (${stats.year})`}</h4>
            <span class="insights-peak-badge">${escapeHtml(peakText)}</span>
          </div>
          <div class="insights-legend">
            <span><i class="leg-dot leg-cash"></i> ${isEn ? 'Cash Disbursed' : 'النقدية الموزعة'}</span>
            <span><i class="leg-dot leg-inv"></i> ${isEn ? 'Invoices Submitted' : 'الفواتير المقدمة'}</span>
          </div>
        </div>
        ${buildMonthlyBarChartSvg(stats, isEn)}
      </div>

      <div class="insights-two-col">
        <div class="insights-sub-panel">
          <div class="insights-panel-head">
            <h4>${isEn ? 'Top Diesel Projects (Tanker)' : 'أعلى المشاريع استهلاكاً للسولار'}</h4>
            <span class="insights-sub-total">${formatNumber(stats.dieselTotalLiters)} ${isEn ? 'L' : 'لتر'} • ${formatNumber(stats.dieselTotalAmount)} ${curr}</span>
          </div>
          <div class="insights-bars-list">${dieselHtml}</div>
        </div>

        <div class="insights-sub-panel">
          <div class="insights-panel-head">
            <h4>${isEn ? 'Expense Categories Breakdown' : 'توزيع بنود المصروفات الرئيسية'}</h4>
            <span class="insights-sub-total">${formatNumber(stats.categoriesTotal)} ${curr}</span>
          </div>
          <div class="insights-donut-wrap">
            ${buildCategoriesDonutSvg(stats, isEn)}
            <div class="insights-cat-list">${catLegendHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAnnualChartsDashboard(data, year, collapsed = false) {
    if (typeof document === 'undefined') return null;
    const bodyEl = document.getElementById('annualChartsBody');
    const toggleBtn = document.getElementById('btnToggleAnnualCharts');
    const yearBadge = document.getElementById('annualChartsYearLabel');
    if (!bodyEl) return null;

    const stats = computeAnnualChartsData(data, year);
    if (yearBadge) yearBadge.textContent = String(stats.year);
    if (toggleBtn) toggleBtn.textContent = collapsed ? 'إظهار الرسوم البيانية ▼' : 'إخفاء الرسوم ▲';

    if (collapsed) {
      bodyEl.classList.add('hidden');
      return stats;
    }

    bodyEl.classList.remove('hidden');
    bodyEl.innerHTML = buildInsightsCardsHtml(stats, false);
    return stats;
  }

  function buildInsightsPrintDocumentHtml(data, year, isEn, headerBuilder, footerBuilder) {
    const stats = computeAnnualChartsData(data, year);
    const dir = isEn ? 'ltr' : 'rtl';
    const curr = isEn ? 'QAR' : 'ر.ق';

    const headerHtml = headerBuilder({
      isEn,
      docTitle: isEn ? `EXECUTIVE FINANCIAL ANALYTICS & CHARTS (${stats.year})` : `تقرير التحليلات المالية والرسوم البيانية (${stats.year})`,
      voucherNo: `ANL-${stats.year}-001`,
      periodText: isEn ? `Full Fiscal Year ${stats.year}` : `السنة المالية الكاملة ${stats.year}`,
      kpis: [
        { label: isEn ? 'Annual Cash Disbursed' : 'إجمالي المنصرف السنوي', value: `${formatNumber(stats.yearTotalDistributed)} ${curr}`, colorClass: 'corp-text-blue' },
        { label: isEn ? 'Annual Invoices Submitted' : 'إجمالي الفواتير السنوية', value: `${formatNumber(stats.yearTotalInvoices)} ${curr}`, colorClass: 'corp-text-purple' },
        { label: isEn ? 'Tanker Diesel Total' : 'إجمالي سولار التانكر', value: `${formatNumber(stats.dieselTotalAmount)} ${curr}`, colorClass: 'corp-text-green' },
        { label: isEn ? 'Diesel Volume' : 'كمية السولار باللتر', value: `${formatNumber(stats.dieselTotalLiters)} ${isEn ? 'L' : 'لتر'}`, colorClass: 'corp-text-amber' }
      ]
    });

    const footerHtml = footerBuilder({
      isEn,
      tafqeetLabel: isEn ? 'Annual Total Disbursed in Words:' : 'إجمالي المنصرف السنوي كتابة بالحروف:',
      tafqeetAmount: stats.yearTotalDistributed
    });

    return `
      <div class="corp-print-sheet corp-insights-print" dir="${dir}">
        ${headerHtml}
        <div class="corp-insights-print-body">
          ${buildInsightsCardsHtml(stats, isEn)}
        </div>
        ${footerHtml}
      </div>
    `;
  }

  const exported = {
    computeAnnualChartsData,
    buildMonthlyBarChartSvg,
    buildCategoriesDonutSvg,
    buildInsightsCardsHtml,
    renderAnnualChartsDashboard,
    buildInsightsPrintDocumentHtml
  };

  if (root) {
    Object.assign(root, exported);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
