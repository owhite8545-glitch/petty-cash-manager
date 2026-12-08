// ============================================================================
// js/erp-dialogs.js
// Clean Anti-AI Enterprise Modal Dialogs replacing browser alert/confirm/prompt
// Supports Alert, Confirm (Normal / Danger), and Prompt (Text / Password)
// ============================================================================

(function (root) {
  let _dialogQueue = Promise.resolve();

  function _isCustomStub(fn) {
    if (typeof fn !== 'function') return false;
    try {
      return !Function.prototype.toString.call(fn).includes('[native code]');
    } catch (e) {
      return false;
    }
  }

  function _inferTitle(mode, message, explicitTitle) {
    if (explicitTitle) return explicitTitle;
    const msg = String(message || '');
    if (mode === 'prompt') return 'إدخال بيانات مطلوبة';
    if (mode === 'confirm') {
      if (/حذف|مسح|إلغاء|نهائياً|تراجع/.test(msg)) return 'تأكيد إجراء هام';
      return 'تأكيد العملية';
    }
    if (/فشل|خطأ|تحذير|ممتلئة|غير صحيح|لا يمكن|منع الازدواجية/.test(msg)) return 'تنبيه هام';
    return 'إشعار النظام';
  }

  function _isDangerMessage(message, opts) {
    if (opts && typeof opts.danger === 'boolean') return opts.danger;
    return /حذف|مسح|نهائياً|تصفير/.test(String(message || ''));
  }

  function _openErpSystemDialog({ mode, message, defaultValue = '', opts = {} }) {
    // Headless Node environment without DOM
    if (typeof document === 'undefined') {
      if (mode === 'confirm') return Promise.resolve(true);
      if (mode === 'prompt') return Promise.resolve(defaultValue);
      return Promise.resolve();
    }

    // Preserve compatibility with automated browser E2E harnesses that explicitly stub native window.alert/confirm/prompt
    if (!opts.forceModal && typeof window !== 'undefined') {
      if (mode === 'alert' && _isCustomStub(window.alert)) {
        window.alert(message);
        return Promise.resolve();
      }
      if (mode === 'confirm' && _isCustomStub(window.confirm)) {
        return Promise.resolve(Boolean(window.confirm(message)));
      }
      if (mode === 'prompt' && _isCustomStub(window.prompt)) {
        return Promise.resolve(window.prompt(message, defaultValue));
      }
    }

    const run = () => new Promise((resolve) => {
      const overlay = document.getElementById('erpSystemDialog');
      if (!overlay) {
        // Safe fallback if markup is absent
        if (mode === 'confirm') return resolve(false);
        if (mode === 'prompt') return resolve(null);
        return resolve();
      }

      const titleEl = document.getElementById('erpSysDialogTitle');
      const msgEl = document.getElementById('erpSysDialogMessage');
      const inputWrap = document.getElementById('erpSysDialogInputWrap');
      const inputEl = document.getElementById('erpSysDialogInput');
      const btnCancel = document.getElementById('erpSysDialogCancelBtn');
      const btnConfirm = document.getElementById('erpSysDialogConfirmBtn');
      const btnClose = document.getElementById('erpSysDialogCloseBtn');

      const titleText = _inferTitle(mode, message, opts.title);
      const isDanger = mode === 'confirm' && _isDangerMessage(message, opts);

      if (titleEl) titleEl.textContent = titleText;
      if (msgEl) msgEl.textContent = String(message || '');

      if (mode === 'prompt') {
        inputWrap?.classList.remove('hidden');
        if (inputEl) {
          inputEl.type = opts.inputType || 'text';
          inputEl.value = defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : '';
          inputEl.placeholder = opts.placeholder || '';
        }
      } else {
        inputWrap?.classList.add('hidden');
      }

      if (btnCancel) {
        btnCancel.classList.toggle('hidden', mode === 'alert');
        btnCancel.textContent = opts.cancelText || 'إلغاء';
      }

      if (btnConfirm) {
        btnConfirm.textContent = opts.confirmText || (mode === 'alert' ? 'حسناً' : (isDanger ? 'نعم، تأكيد الحذف' : 'تأكيد'));
        btnConfirm.className = isDanger ? 'erp-btn-danger' : 'erp-btn-submit';
      }

      let settled = false;
      function cleanup(result) {
        if (settled) return;
        settled = true;
        overlay.classList.add('hidden');
        btnConfirm?.removeEventListener('click', onConfirm);
        btnCancel?.removeEventListener('click', onCancel);
        btnClose?.removeEventListener('click', onCancel);
        overlay.removeEventListener('click', onBackdrop);
        window.removeEventListener('keydown', onKeyDown, true);
        resolve(result);
      }

      function onConfirm() {
        if (mode === 'confirm') return cleanup(true);
        if (mode === 'prompt') return cleanup(inputEl ? inputEl.value : '');
        return cleanup(undefined);
      }

      function onCancel() {
        if (mode === 'confirm') return cleanup(false);
        if (mode === 'prompt') return cleanup(null);
        return cleanup(undefined);
      }

      function onBackdrop(e) {
        if (e.target === overlay) onCancel();
      }

      function onKeyDown(e) {
        if (overlay.classList.contains('hidden')) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          onConfirm();
        }
      }

      btnConfirm?.addEventListener('click', onConfirm);
      btnCancel?.addEventListener('click', onCancel);
      btnClose?.addEventListener('click', onCancel);
      overlay.addEventListener('click', onBackdrop);
      window.addEventListener('keydown', onKeyDown, true);

      overlay.classList.remove('hidden');
      setTimeout(() => {
        if (mode === 'prompt' && inputEl) {
          inputEl.focus();
          inputEl.select();
        } else if (btnConfirm) {
          btnConfirm.focus();
        }
      }, 30);
    });

    const next = _dialogQueue.then(run, run);
    _dialogQueue = next.catch(() => {});
    return next;
  }

  function erpAlert(message, opts = {}) {
    return _openErpSystemDialog({ mode: 'alert', message, opts });
  }

  function erpConfirm(message, opts = {}) {
    return _openErpSystemDialog({ mode: 'confirm', message, opts });
  }

  function erpPrompt(message, defaultValue = '', opts = {}) {
    return _openErpSystemDialog({ mode: 'prompt', message, defaultValue, opts });
  }

  const exported = { erpAlert, erpConfirm, erpPrompt };
  if (root) {
    Object.assign(root, exported);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
