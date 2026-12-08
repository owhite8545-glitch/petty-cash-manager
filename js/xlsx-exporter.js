// ============================================================================
// js/xlsx-exporter.js
// Zero-Dependency Pure-JS OpenXML Styled Multi-Sheet Excel (.xlsx) Generator
// Produces genuine PKZIP + SpreadsheetML workbooks with RTL/LTR views,
// corporate Heliopolis headers, accounting number formats (#,##0.00),
// merged banners, zebra striping, auto column widths & formula-injection guard
// ============================================================================

(function (root) {
  // Lazily computed standard IEEE 802.3 CRC-32 lookup table (safe in minimal VM sandboxes)
  let CRC32_TABLE = null;
  function _getCrc32Table() {
    if (CRC32_TABLE) return CRC32_TABLE;
    CRC32_TABLE = typeof Uint32Array !== 'undefined' ? new Uint32Array(256) : new Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      CRC32_TABLE[i] = c >>> 0;
    }
    return CRC32_TABLE;
  }

  function _crc32(bytes) {
    const tbl = _getCrc32Table();
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = tbl[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function _utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(str, 'utf8'));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return new Uint8Array(out);
  }

  function _u16(n) {
    return [n & 0xFF, (n >>> 8) & 0xFF];
  }

  function _u32(n) {
    return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF];
  }

  // Standard PKZIP STORED archive writer (100% compatible with Excel, LibreOffice, Google Sheets, Python zipfile)
  function _buildZipArchive(files) {
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);

    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = _utf8Bytes(file.name);
      const dataBytes = typeof file.data === 'string' ? _utf8Bytes(file.data) : file.data;
      const crc = _crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name + data)
      const localHeader = new Uint8Array([
        0x50, 0x4B, 0x03, 0x04, // signature
        20, 0,                  // version needed (2.0)
        0x00, 0x08,             // general purpose bit flag (UTF-8 = bit 11)
        0, 0,                   // compression method: 0 = STORED
        ..._u16(dosTime),
        ..._u16(dosDate),
        ..._u32(crc),
        ..._u32(size),
        ..._u32(size),
        ..._u16(nameBytes.length),
        0, 0                    // extra field length
      ]);

      localChunks.push(localHeader, nameBytes, dataBytes);

      // Central directory header (46 bytes + name)
      const centralHeader = new Uint8Array([
        0x50, 0x4B, 0x01, 0x02, // signature
        20, 0,                  // version made by
        20, 0,                  // version needed
        0x00, 0x08,             // UTF-8 flag
        0, 0,                   // STORED
        ..._u16(dosTime),
        ..._u16(dosDate),
        ..._u32(crc),
        ..._u32(size),
        ..._u32(size),
        ..._u16(nameBytes.length),
        0, 0,                   // extra length
        0, 0,                   // comment length
        0, 0,                   // disk number start
        0, 0,                   // internal file attributes
        0, 0, 0, 0,             // external file attributes
        ..._u32(offset)         // relative offset of local header
      ]);

      centralChunks.push(centralHeader, nameBytes);
      offset += localHeader.length + nameBytes.length + size;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const c of centralChunks) centralSize += c.length;

    const eocd = new Uint8Array([
      0x50, 0x4B, 0x05, 0x06, // end of central dir signature
      0, 0,                   // disk number
      0, 0,                   // start disk
      ..._u16(files.length),
      ..._u16(files.length),
      ..._u32(centralSize),
      ..._u32(centralOffset),
      0, 0                    // comment length
    ]);

    const totalLen = centralOffset + centralSize + eocd.length;
    const result = new Uint8Array(totalLen);
    let cursor = 0;
    for (const chunk of localChunks) { result.set(chunk, cursor); cursor += chunk.length; }
    for (const chunk of centralChunks) { result.set(chunk, cursor); cursor += chunk.length; }
    result.set(eocd, cursor);
    return result;
  }

  function _xmlEsc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function _sanitizeExcelString(val) {
    let str = String(val === null || val === undefined ? '' : val);
    // Neutralize Excel formula injection (CWE-1236)
    if (/^[\s\t\r\n]*[\=\+\-\@]|^[\t\r\n]/.test(str)) {
      str = "'" + str;
    }
    return str;
  }

  function _colLetter(idx0) {
    let n = idx0 + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function _sanitizeSheetName(name, usedSet, idx) {
    let clean = String(name || `Sheet${idx + 1}`)
      .replace(/[\[\]:*?/\\]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 31);
    if (!clean) clean = `Sheet${idx + 1}`;
    let candidate = clean;
    let suffix = 2;
    while (usedSet.has(candidate.toLowerCase())) {
      const tag = ` (${suffix++})`;
      candidate = clean.slice(0, 31 - tag.length) + tag;
    }
    usedSet.add(candidate.toLowerCase());
    return candidate;
  }

  function _buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF1E3A8A"/></top>
      <bottom style="medium"><color rgb="FF1E3A8A"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="9">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="3" fillId="5" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
  }

  /**
   * Builds a worksheet XML from structured sheet spec:
   * { name, rtl, title, subtitle, headers: [...], rows: [[...], ...], totalsRow: [...] }
   */
  function _buildWorksheetXml(sheet, sheetIndex) {
    const rtl = sheet.rtl !== false;
    const headers = Array.isArray(sheet.headers) ? sheet.headers : [];
    const dataRows = Array.isArray(sheet.rows) ? sheet.rows : [];
    const totalsRow = Array.isArray(sheet.totalsRow) ? sheet.totalsRow : null;

    let maxCols = headers.length;
    dataRows.forEach(r => { if (r.length > maxCols) maxCols = r.length; });
    if (totalsRow && totalsRow.length > maxCols) maxCols = totalsRow.length;
    if (maxCols < 2) maxCols = 2;

    const colWidths = new Array(maxCols).fill(12);
    const updateWidth = (colIdx, val) => {
      if (colIdx >= maxCols) return;
      const len = String(val === null || val === undefined ? '' : val).length;
      const estimated = Math.min(44, Math.max(12, Math.ceil(len * 1.25) + 4));
      if (estimated > colWidths[colIdx]) colWidths[colIdx] = estimated;
    };

    headers.forEach((h, i) => updateWidth(i, h));
    dataRows.forEach(r => r.forEach((v, i) => updateWidth(i, v)));
    if (totalsRow) totalsRow.forEach((v, i) => updateWidth(i, v));

    const xmlRows = [];
    const merges = [];
    let rowNum = 1;

    const lastColLet = _colLetter(maxCols - 1);

    // Banner Row 1: Company / Sheet Title
    if (sheet.title) {
      const titleSafe = _xmlEsc(_sanitizeExcelString(sheet.title));
      let cells = `<c r="A${rowNum}" t="inlineStr" s="1"><is><t>${titleSafe}</t></is></c>`;
      for (let c = 1; c < maxCols; c++) {
        cells += `<c r="${_colLetter(c)}${rowNum}" s="1"/>`;
      }
      xmlRows.push(`<row r="${rowNum}" ht="28" customHeight="1">${cells}</row>`);
      merges.push(`A${rowNum}:${lastColLet}${rowNum}`);
      rowNum++;
    }

    // Banner Row 2: Subtitle / Period Info
    if (sheet.subtitle) {
      const subSafe = _xmlEsc(_sanitizeExcelString(sheet.subtitle));
      let cells = `<c r="A${rowNum}" t="inlineStr" s="2"><is><t>${subSafe}</t></is></c>`;
      for (let c = 1; c < maxCols; c++) {
        cells += `<c r="${_colLetter(c)}${rowNum}" s="2"/>`;
      }
      xmlRows.push(`<row r="${rowNum}" ht="22" customHeight="1">${cells}</row>`);
      merges.push(`A${rowNum}:${lastColLet}${rowNum}`);
      rowNum++;
    }

    // Blank spacer row
    if (sheet.title || sheet.subtitle) {
      rowNum++;
    }

    // Header Row
    if (headers.length > 0) {
      const hCells = headers.map((h, c) =>
        `<c r="${_colLetter(c)}${rowNum}" t="inlineStr" s="3"><is><t>${_xmlEsc(_sanitizeExcelString(h))}</t></is></c>`
      ).join('');
      xmlRows.push(`<row r="${rowNum}" ht="24" customHeight="1">${hCells}</row>`);
      rowNum++;
    }

    // Data Rows (with alternating zebra styling & true Excel numbers)
    dataRows.forEach((row, rIdx) => {
      const isZebra = (rIdx % 2 === 1);
      const cells = [];
      for (let c = 0; c < maxCols; c++) {
        const val = row[c];
        const ref = `${_colLetter(c)}${rowNum}`;
        if (typeof val === 'number' && Number.isFinite(val)) {
          const styleIdx = isZebra ? 6 : 4;
          cells.push(`<c r="${ref}" t="n" s="${styleIdx}"><v>${val}</v></c>`);
        } else {
          const styleIdx = isZebra ? 5 : 0;
          const safeStr = _xmlEsc(_sanitizeExcelString(val === undefined || val === null ? '' : val));
          cells.push(`<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t>${safeStr}</t></is></c>`);
        }
      }
      xmlRows.push(`<row r="${rowNum}" ht="20" customHeight="1">${cells.join('')}</row>`);
      rowNum++;
    });

    // Totals Footer Row
    if (totalsRow) {
      const cells = [];
      for (let c = 0; c < maxCols; c++) {
        const val = totalsRow[c];
        const ref = `${_colLetter(c)}${rowNum}`;
        if (typeof val === 'number' && Number.isFinite(val)) {
          cells.push(`<c r="${ref}" t="n" s="8"><v>${val}</v></c>`);
        } else {
          const safeStr = _xmlEsc(_sanitizeExcelString(val === undefined || val === null ? '' : val));
          cells.push(`<c r="${ref}" t="inlineStr" s="7"><is><t>${safeStr}</t></is></c>`);
        }
      }
      xmlRows.push(`<row r="${rowNum}" ht="24" customHeight="1">${cells.join('')}</row>`);
    }

    const colsXml = colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const mergeXml = merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView ${sheetIndex === 0 ? 'tabSelected="1" ' : ''}rightToLeft="${rtl ? '1' : '0'}" workbookViewId="0"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${xmlRows.join('')}</sheetData>
  ${mergeXml}
</worksheet>`;
  }

  /**
   * Creates a genuine binary .xlsx workbook (Uint8Array) containing one or more styled sheets.
   */
  function createStyledXlsxWorkbook(sheets) {
    const validSheets = (Array.isArray(sheets) && sheets.length > 0)
      ? sheets
      : [{ name: 'Sheet1', rtl: true, headers: ['البيان'], rows: [['لا توجد بيانات']] }];

    const usedNames = new Set();
    const normalized = validSheets.map((s, i) => ({
      ...s,
      safeName: _sanitizeSheetName(s.name, usedNames, i)
    }));

    const contentTypesOverrides = normalized.map((_, i) =>
      `  <Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('\n');

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${contentTypesOverrides}
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const sheetTags = normalized.map((s, i) =>
      `    <sheet name="${_xmlEsc(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    ).join('\n');

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
${sheetTags}
  </sheets>
</workbook>`;

    const wbRelTags = normalized.map((_, i) =>
      `  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ).join('\n');

    const stylesRelId = `rId${normalized.length + 1}`;
    const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRelTags}
  <Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const zipFiles = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
      { name: 'xl/styles.xml', data: _buildStylesXml() }
    ];

    normalized.forEach((s, i) => {
      zipFiles.push({
        name: `xl/worksheets/sheet${i + 1}.xml`,
        data: _buildWorksheetXml(s, i)
      });
    });

    return _buildZipArchive(zipFiles);
  }

  function triggerXlsxDownload(uint8Bytes, filename) {
    const cleanName = filename.endsWith('.xlsx') ? filename : `${filename.replace(/\.csv$/i, '')}.xlsx`;
    const blob = new Blob([uint8Bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    a.click();
    URL.revokeObjectURL(url);
    return cleanName;
  }

  const exported = {
    createStyledXlsxWorkbook,
    triggerXlsxDownload
  };

  if (root) {
    Object.assign(root, exported);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
