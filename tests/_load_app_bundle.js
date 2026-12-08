/**
 * tests/_load_app_bundle.js
 * Loads all js/*.js modules + app.js in the exact same order as index.html
 * so vm.runInContext test suites execute the true modular browser bundle.
 */
const fs = require('fs');
const path = require('path');

const MODULE_LOAD_ORDER = [
  'js/money-and-format.js',
  'js/i18n-translator.js',
  'js/erp-dialogs.js',
  'js/xlsx-exporter.js',
  'js/aging-alerts.js',
  'js/insights-charts.js',
  'js/print-engine.js',
  'app.js'
];

function loadAppBundleSource(rootDir = path.join(__dirname, '..')) {
  const parts = [];
  for (const rel of MODULE_LOAD_ORDER) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full)) {
      parts.push(`\n// ===== MODULE: ${rel} =====\n` + fs.readFileSync(full, 'utf8'));
    }
  }
  return parts.join('\n');
}

module.exports = { MODULE_LOAD_ORDER, loadAppBundleSource };
