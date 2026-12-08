// ============================================================================
// js/money-and-format.js
// Core Financial Arithmetic (Integer Minor Units), Formatting, Dates,
// CSV Injection Mitigation, CSP-Safe Math Evaluator & Arabic/English Tafqeet
// ============================================================================

const ARABIC_MONTHS = [
  '',
  'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const ARABIC_DAYS = [
  'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'
];

const ENGLISH_MONTHS = [
  '',
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const ENGLISH_DAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

function getEnglishDayName(y, m, d) {
  const dt = new Date(y, m - 1, d);
  return ENGLISH_DAYS[dt.getDay()];
}

// ============================================================================
// Financial Arithmetic Engine (Integer Minor Units - Qatari Dirhams / Cents)
// Prevents floating-point accumulation errors (e.g. 1,000 x 0.01 = 10.00 exactly)
// ============================================================================

function toCents(val) {
  if (val === null || val === undefined || val === '') return 0;
  const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, '').trim());
  if (isNaN(num) || !isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  if (isNaN(cents) || !isFinite(cents)) return 0;
  return Number((cents / 100).toFixed(2));
}

function addMoney(a, b) {
  return fromCents(toCents(a) + toCents(b));
}

function subMoney(a, b) {
  return fromCents(toCents(a) - toCents(b));
}

function mulMoney(val, factor) {
  return fromCents(Math.round(toCents(val) * factor));
}

function sumMoney(items, extractor) {
  let centsSum = 0;
  if (Array.isArray(items)) {
    for (let i = 0; i < items.length; i++) {
      const val = extractor ? extractor(items[i]) : items[i];
      centsSum += toCents(val);
    }
  }
  return fromCents(centsSum);
}

function validateMonetaryInput(val, allowNegative = false) {
  if (val === null || val === undefined || val === '') return { valid: false, value: 0 };
  const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, '').trim());
  if (isNaN(num) || !isFinite(num)) return { valid: false, value: 0 };
  if (!allowNegative && num < 0) return { valid: false, value: 0 };
  if (num > 1000000000) return { valid: false, value: 0 }; // 1 billion limit
  return { valid: true, value: fromCents(Math.round(num * 100)) };
}

function formatNumber(val, forceTwoDecimals = false) {
  const cents = toCents(val);
  const num = fromCents(cents);
  const isNeg = num < 0;
  const absNum = Math.abs(num);
  const hasCents = (Math.abs(cents) % 100) !== 0;
  const opts = (forceTwoDecimals || hasCents)
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { minimumFractionDigits: 0, maximumFractionDigits: 2 };
  const formatted = absNum.toLocaleString('en-US', opts);
  return isNeg ? ('\u200E-' + formatted) : formatted;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeArabic(str) {
  if (!str) return '';
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove Arabic tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

function matchArabicSearch(text, query) {
  if (!query) return true;
  const nText = normalizeArabic(text);
  const nQuery = normalizeArabic(query);
  return nText.includes(nQuery) || nText.replace(/\s+/g, '').includes(nQuery.replace(/\s+/g, ''));
}

function formatCsvCell(cell) {
  if (cell === null || cell === undefined) return '""';
  if (typeof cell === 'number') return String(cell);
  let str = String(cell);
  // CSV Formula Injection mitigation (CWE-1236): Prepend single quote if string starts with formula triggers (even after whitespace/newlines)
  if (/^[\s\t\r\n]*[\=\+\-\@]|^[\t\r\n]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function parseDateParts(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

function formatDateKey(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getLocalTodayDateKey(now = new Date()) {
  return formatDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getDayOfWeekIndex(year, month, day) {
  return new Date(year, month - 1, day).getDay(); // 5 = Friday
}

function getArabicDayName(year, month, day) {
  return ARABIC_DAYS[getDayOfWeekIndex(year, month, day)];
}

function isFridayDate(dateStr) {
  const { y, m, d } = parseDateParts(dateStr);
  return getDayOfWeekIndex(y, m, d) === 5;
}

function getPersonDisplayName(person) {
  if (!person) return '';
  return person.name && person.name.trim() ? person.name.trim() : `شخص رقم ${person.num}`;
}

// Pure-JS CSP-Safe Recursive-Descent Arithmetic Evaluator (zero eval / zero Function)
function evaluateArithmeticExpression(rawExpr) {
  if (typeof rawExpr !== 'string') return NaN;
  const expr = rawExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!expr || expr.length > 120 || !/^[0-9+\-*/.()]+$/.test(expr)) return NaN;

  let pos = 0;
  function parseExpr() {
    let val = parseTerm();
    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const op = expr[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }
  function parseTerm() {
    let val = parseFactor();
    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/')) {
      const op = expr[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) return NaN;
        val = val / right;
      } else {
        val = val * right;
      }
    }
    return val;
  }
  function parseFactor() {
    if (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const sign = expr[pos++] === '-' ? -1 : 1;
      return sign * parseFactor();
    }
    if (expr[pos] === '(') {
      pos++;
      const val = parseExpr();
      if (expr[pos] !== ')') return NaN;
      pos++;
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < expr.length && ((expr[pos] >= '0' && expr[pos] <= '9') || expr[pos] === '.')) {
      if (expr[pos] === '.') {
        if (hasDot) return NaN;
        hasDot = true;
      }
      pos++;
    }
    if (pos === start) return NaN;
    const num = parseFloat(expr.slice(start, pos));
    return Number.isFinite(num) ? num : NaN;
  }

  const result = parseExpr();
  if (pos !== expr.length || !Number.isFinite(result)) return NaN;
  return Number(result.toFixed(4));
}

// ============================================================================
// Corporate Tafqeet & Currency In Words Engine (Qatari Riyals - QAR)
// ============================================================================

function moneyToArabicWords(amount) {
  const cents = Math.round(Math.abs(amount) * 100);
  const riyals = Math.floor(cents / 100);
  const dirhams = cents % 100;

  if (riyals === 0 && dirhams === 0) return 'فقط صفر ريال قطري لا غير';

  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
    'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  function convertGroup(n) {
    if (n === 0) return '';
    let res = '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h > 0) res += hundreds[h];
    if (rem > 0) {
      if (res) res += ' و';
      if (rem < 20) {
        res += ones[rem];
      } else {
        const u = rem % 10;
        const t = Math.floor(rem / 10);
        if (u > 0) res += ones[u] + ' و';
        res += tens[t];
      }
    }
    return res;
  }

  let parts = [];
  const millions = Math.floor(riyals / 1000000);
  const thousands = Math.floor((riyals % 1000000) / 1000);
  const remainingRiyals = riyals % 1000;

  if (millions > 0) {
    if (millions === 1) parts.push('مليون');
    else if (millions === 2) parts.push('مليونان');
    else if (millions >= 3 && millions <= 10) parts.push(convertGroup(millions) + ' ملايين');
    else parts.push(convertGroup(millions) + ' مليون');
  }

  if (thousands > 0) {
    if (thousands === 1) parts.push('ألف');
    else if (thousands === 2) parts.push('ألفان');
    else if (thousands >= 3 && thousands <= 10) parts.push(convertGroup(thousands) + ' آلاف');
    else parts.push(convertGroup(thousands) + ' ألف');
  }

  if (remainingRiyals > 0) {
    parts.push(convertGroup(remainingRiyals));
  }

  let text = parts.join(' و');
  let result = 'فقط ' + (text ? text + ' ريالاً قطرياً' : '');

  if (dirhams > 0) {
    const dirhamText = convertGroup(dirhams);
    result += (text ? ' و' : 'فقط ') + dirhamText + ' درهماً';
  }

  return result + ' لا غير';
}

function moneyToEnglishWords(amount) {
  const cents = Math.round(Math.abs(amount) * 100);
  const riyals = Math.floor(cents / 100);
  const dirhams = cents % 100;

  if (riyals === 0 && dirhams === 0) return 'Only Zero Qatari Riyals Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertGroup(n) {
    if (n === 0) return '';
    let res = '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h > 0) {
      res += ones[h] + ' Hundred';
      if (rem > 0) res += ' and ';
    }
    if (rem > 0) {
      if (rem < 20) {
        res += ones[rem];
      } else {
        const u = rem % 10;
        const t = Math.floor(rem / 10);
        res += tens[t];
        if (u > 0) res += '-' + ones[u];
      }
    }
    return res;
  }

  let parts = [];
  const millions = Math.floor(riyals / 1000000);
  const thousands = Math.floor((riyals % 1000000) / 1000);
  const remaining = riyals % 1000;

  if (millions > 0) parts.push(convertGroup(millions) + ' Million');
  if (thousands > 0) parts.push(convertGroup(thousands) + ' Thousand');
  if (remaining > 0) parts.push(convertGroup(remaining));

  let text = parts.join(', ');
  let result = 'Only ' + (text ? text + ' Qatari Riyals' : '');

  if (dirhams > 0) {
    result += (text ? ' and ' : 'Only ') + convertGroup(dirhams) + ' Dirhams';
  }

  return result + ' Only';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ARABIC_MONTHS,
    ARABIC_DAYS,
    ENGLISH_MONTHS,
    ENGLISH_DAYS,
    getEnglishDayName,
    toCents,
    fromCents,
    addMoney,
    subMoney,
    mulMoney,
    sumMoney,
    validateMonetaryInput,
    formatNumber,
    escapeHtml,
    normalizeArabic,
    matchArabicSearch,
    formatCsvCell,
    parseDateParts,
    formatDateKey,
    getLocalTodayDateKey,
    getDaysInMonth,
    getDayOfWeekIndex,
    getArabicDayName,
    isFridayDate,
    getPersonDisplayName,
    evaluateArithmeticExpression,
    moneyToArabicWords,
    moneyToEnglishWords
  };
}
