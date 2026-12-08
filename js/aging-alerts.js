// ============================================================================
// js/aging-alerts.js
// Smart Overdue Custody Aging Engine & Senior-Friendly Alert Renderer
// Detects drivers/staff with unsettled petty cash advances open >= N days
// ============================================================================

(function (root) {
  function _daysBetweenDateKeys(olderKey, newerKey) {
    if (!olderKey || !newerKey) return 0;
    const a = parseDateParts(olderKey);
    const b = parseDateParts(newerKey);
    const utcA = Date.UTC(a.y, a.m - 1, a.d);
    const utcB = Date.UTC(b.y, b.m - 1, b.d);
    return Math.floor((utcB - utcA) / (24 * 60 * 60 * 1000));
  }

  /**
   * Computes post-settlement aging for every active (non-archived) person.
   * Uses integer-cent arithmetic so zero floating-point drift occurs.
   */
  function computeOverdueCustodyAlerts(data, refDateStr, minDays = 7) {
    if (!data || !Array.isArray(data.people)) {
      return { items: [], totalAmount: 0, criticalCount: 0, warningCount: 0, thresholdDays: minDays, refDate: refDateStr || '' };
    }

    const refDate = (typeof refDateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(refDateStr))
      ? refDateStr
      : getLocalTodayDateKey();
    const threshold = Math.max(1, Number(minDays) || 7);

    const entries = data.entries || {};
    const sortedDates = Object.keys(entries)
      .filter(dk => /^\d{4}-\d{2}-\d{2}$/.test(dk) && dk <= refDate)
      .sort();

    // Per-person chronological ledger pass
    const ledgerMap = new Map();
    for (const p of data.people) {
      if (!p || p.archived) continue;
      // Ignore special notes row (#94 ملاحظات) or blank unnamed slots with no real custody
      const cleanName = (p.name || '').trim();
      if (!cleanName || cleanName === 'ملاحظات') continue;
      ledgerMap.set(p.id, {
        person: p,
        balCents: 0,
        openSinceDate: null,
        lastCashDate: null,
        lastInvoiceDate: null
      });
    }

    for (const dk of sortedDates) {
      const dayObj = entries[dk];
      if (!dayObj || typeof dayObj !== 'object') continue;
      for (const [pid, e] of Object.entries(dayObj)) {
        const rec = ledgerMap.get(pid);
        if (!rec || !e) continue;

        const cC = toCents(e.cash);
        const iC = toCents(e.invoice);
        const rC = toCents(e.returnedCash);
        if (cC === 0 && iC === 0 && rC === 0) continue;

        const prevBal = rec.balCents;
        rec.balCents += (cC - (iC + rC));

        if (cC > 0) {
          rec.lastCashDate = dk;
          if (prevBal <= 0 && rec.balCents > 0) {
            rec.openSinceDate = dk;
          } else if (!rec.openSinceDate && rec.balCents > 0) {
            rec.openSinceDate = dk;
          }
        }
        if (iC > 0 || rC > 0) {
          rec.lastInvoiceDate = dk;
        }
        if (rec.balCents <= 0) {
          rec.openSinceDate = null;
        }
      }
    }

    const items = [];
    let totalCents = 0;
    let criticalCount = 0;
    let warningCount = 0;

    for (const rec of ledgerMap.values()) {
      if (rec.balCents <= 0 || !rec.openSinceDate) continue;
      const daysOverdue = _daysBetweenDateKeys(rec.openSinceDate, refDate);
      if (daysOverdue >= threshold) {
        const openBalance = fromCents(rec.balCents);
        const severity = daysOverdue >= 15 ? 'critical' : 'warning';
        if (severity === 'critical') criticalCount++;
        else warningCount++;
        totalCents += rec.balCents;

        items.push({
          personId: rec.person.id,
          num: rec.person.num,
          name: getPersonDisplayName(rec.person),
          role: rec.person.role === 'staff' ? 'staff' : 'driver',
          meta: rec.person.meta || '',
          openBalance,
          openSinceDate: rec.openSinceDate,
          lastCashDate: rec.lastCashDate || rec.openSinceDate,
          lastInvoiceDate: rec.lastInvoiceDate || null,
          daysOverdue,
          severity
        });
      }
    }

    items.sort((a, b) => (b.daysOverdue - a.daysOverdue) || (b.openBalance - a.openBalance));

    return {
      items,
      totalAmount: fromCents(totalCents),
      criticalCount,
      warningCount,
      thresholdDays: threshold,
      refDate
    };
  }

  function buildAgingWhatsAppReminder(item) {
    if (!item) return '';
    return [
      '*شركة هليوبولس للكهرباء و التجارة و المقاولات ذ.م.م.*',
      'تذكير ودي بتسليم فواتير العهدة (البيتي كاش)',
      '-------------------------',
      `الاسم: *${item.name}* (#${item.num})${item.meta ? ` - ${item.meta}` : ''}`,
      `الرصيد المعلّق بالعهدة: *${formatNumber(item.openBalance)} ر.ق*`,
      `أقدم سلفة مفتوحة: ${item.openSinceDate} (منذ ${item.daysOverdue} يوم)`,
      item.lastInvoiceDate ? `آخر فاتورة مسجلة: ${item.lastInvoiceDate}` : 'لم يتم تسليم فواتير بعد على هذه السلفة',
      '-------------------------',
      'يرجى التكرم بتسليم الفواتير أو تسوية العهدة في أقرب وقت. شكراً لتعاونكم.'
    ].join('\n');
  }

  function renderAgingAlertsUI(options) {
    if (typeof document === 'undefined') return null;
    const { data, refDate, thresholdDays, expanded, onChangeThreshold, onToggleExpand, onOpenPerson, onShareWhatsApp } = options;

    const result = computeOverdueCustodyAlerts(data, refDate, thresholdDays);

    // Update Tab 1 quick overdue filter count badge
    const overdueCountEl = document.getElementById('countOverdueAging');
    if (overdueCountEl) overdueCountEl.textContent = String(result.items.length);

    // Render compact expandable banner in Tab 1 + Summary panel in Tab 7
    const targets = [
      { containerId: 'dailyAgingAlertCard', compact: true },
      { containerId: 'custodyAgingAlertCard', compact: false }
    ];

    targets.forEach(({ containerId, compact }) => {
      const box = document.getElementById(containerId);
      if (!box) return;

      if (result.items.length === 0) {
        if (compact) {
          box.classList.add('hidden');
          box.innerHTML = '';
        } else {
          box.classList.remove('hidden');
          box.innerHTML = `
            <div class="aging-clean-ok">
              <span>✓ لا توجد عُهد متأخرة أكثر من ${result.thresholdDays} أيام حتى تاريخ ${escapeHtml(result.refDate)}.</span>
              <div class="aging-threshold-group">
                ${[7, 15, 30].map(d => `<button type="button" class="aging-th-btn ${result.thresholdDays === d ? 'active' : ''}" data-aging-th="${d}">+${d} يوم</button>`).join('')}
              </div>
            </div>
          `;
          box.querySelectorAll('[data-aging-th]').forEach(btn => {
            btn.addEventListener('click', () => onChangeThreshold(Number(btn.getAttribute('data-aging-th'))));
          });
        }
        return;
      }

      box.classList.remove('hidden');
      const showRows = !compact || expanded;

      const rowsHtml = result.items.map(item => {
        const badgeCls = item.severity === 'critical' ? 'aging-badge-critical' : 'aging-badge-warn';
        const roleTag = item.role === 'staff' ? 'ستاف' : 'سائق';
        return `
          <tr>
            <td style="text-align: center; font-weight: 800;">#${item.num}</td>
            <td>
              <strong>${escapeHtml(item.name)}</strong>
              <small class="text-muted" style="margin-inline-start: 6px;">(${roleTag}${item.meta ? ` • ${escapeHtml(item.meta)}` : ''})</small>
            </td>
            <td style="text-align: center;">
              <span class="aging-days-badge ${badgeCls}">منذ ${item.daysOverdue} يوم</span>
            </td>
            <td style="text-align: center; font-weight: 800; color: #b45309; font-variant-numeric: tabular-nums;">
              ${formatNumber(item.openBalance)} ر.ق
            </td>
            <td style="text-align: center; font-size: 0.84rem; color: var(--text-muted);">${escapeHtml(item.openSinceDate)}</td>
            <td style="text-align: center;">
              <div style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: center;">
                <button type="button" class="btn btn-sm btn-outline" data-aging-open="${escapeHtml(item.personId)}">📄 صفحته</button>
                <button type="button" class="btn btn-sm btn-whatsapp" data-aging-wa="${escapeHtml(item.personId)}">📲 تذكير واتساب</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      box.innerHTML = `
        <div class="aging-alert-header">
          <div class="aging-alert-summary">
            <span class="aging-alert-pill ${result.criticalCount > 0 ? 'is-critical' : ''}">⏰ ${result.items.length} عهدة متأخرة</span>
            <div class="aging-alert-text">
              <strong>تنبيه العُهد المتأخرة (أكثر من ${result.thresholdDays} أيام بدون تصفية)</strong>
              <span>إجمالي المبالغ المفتوحة: <strong>${formatNumber(result.totalAmount)} ر.ق</strong>${result.criticalCount > 0 ? ` • منها ${result.criticalCount} متأخرة +15 يوم` : ''}</span>
            </div>
          </div>
          <div class="aging-alert-controls">
            <div class="aging-threshold-group" role="group" aria-label="مدة التأخير">
              ${[7, 15, 30].map(d => `<button type="button" class="aging-th-btn ${result.thresholdDays === d ? 'active' : ''}" data-aging-th="${d}">+${d} يوم</button>`).join('')}
            </div>
            ${compact ? `<button type="button" class="btn btn-sm btn-outline" data-aging-toggle="1">${expanded ? 'إخفاء القائمة ▲' : 'عرض الأسماء ▼'}</button>` : ''}
          </div>
        </div>
        ${showRows ? `
          <div class="table-responsive aging-table-wrap">
            <table class="data-table aging-table">
              <thead>
                <tr>
                  <th style="width: 60px; text-align: center;">#</th>
                  <th>الاسم والفئة</th>
                  <th style="width: 130px; text-align: center;">مدة التأخير</th>
                  <th style="width: 145px; text-align: center;">الرصيد المعلّق</th>
                  <th style="width: 120px; text-align: center;">تاريخ أقدم سلفة</th>
                  <th style="width: 220px; text-align: center;">إجراء سريع</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        ` : ''}
      `;

      box.querySelectorAll('[data-aging-th]').forEach(btn => {
        btn.addEventListener('click', () => onChangeThreshold(Number(btn.getAttribute('data-aging-th'))));
      });
      box.querySelector('[data-aging-toggle]')?.addEventListener('click', () => onToggleExpand());
      box.querySelectorAll('[data-aging-open]').forEach(btn => {
        btn.addEventListener('click', () => onOpenPerson(btn.getAttribute('data-aging-open')));
      });
      box.querySelectorAll('[data-aging-wa]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pid = btn.getAttribute('data-aging-wa');
          const found = result.items.find(x => x.personId === pid);
          if (found) onShareWhatsApp(found);
        });
      });
    });

    return result;
  }

  const exported = {
    computeOverdueCustodyAlerts,
    buildAgingWhatsAppReminder,
    renderAgingAlertsUI
  };

  if (root) {
    Object.assign(root, exported);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
