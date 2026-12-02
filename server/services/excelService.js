const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { KAIZEN_COLUMNS, SHIFT_OPTIONS, STATUS_OPTIONS } = require('../config/constants');
const { parseDateUTC } = require('../utils/dateUtils');

const LOGO_PATH = path.join(__dirname, '..', 'assets', 'tiei-logo.jpg');

const HEADER_FILLS = {
  request: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA6A6A6' } },
  priority: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8CBAD' } },
  execution: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } },
  handover: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA6A6A6' } },
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FF1F2937' } },
  left: { style: 'thin', color: { argb: 'FF1F2937' } },
  bottom: { style: 'thin', color: { argb: 'FF1F2937' } },
  right: { style: 'thin', color: { argb: 'FF1F2937' } },
};

function normalizeHeader(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const HEADER_TO_KEY_MAP = (() => {
  const map = new Map();
  for (const col of KAIZEN_COLUMNS) {
    map.set(normalizeHeader(col.header), col.key);
    map.set(normalizeHeader(col.key), col.key);
  }
  // Common variants / typos from legacy sheets
  map.set('sl no', 'controlNo');
  map.set('request date', 'requestedDate');
  map.set('line dept', 'requestingDeptLine');
  map.set('dept line', 'requestingDeptLine');
  map.set('job name', 'kaizenName');
  map.set('quantity requested', 'qty');
  map.set('kaizen requested by name', 'requestedBy');
  map.set('status', 'kaizenStatus');
  map.set('handover date', 'completionDate');
  map.set('kaizen requested done by', 'carryoutBy');
  map.set('counter measure', 'countermeasure');
  return map;
})();

function normalizeShift(value, fallbackShift = 'Yellow') {
  const s = String(value || '').trim().toLowerCase();
  if (s.startsWith('y')) return 'Yellow';
  if (s.startsWith('w')) return 'White';
  return fallbackShift;
}

function normalizeStatus(value) {
  const s = String(value || '').trim().toLowerCase();
  if (!s) return 'Pending';
  const match = STATUS_OPTIONS.find((opt) => opt.toLowerCase() === s);
  if (match) return match;
  if (s.includes('comp') || s.includes('done') || s.includes('close')) return 'Completed';
  if (s.includes('prog') || s.includes('wip') || s.includes('start')) return 'In Progress';
  if (s.includes('hold')) return 'On Hold';
  if (s.includes('cancel')) return 'Cancelled';
  return 'Pending';
}

function populateMonitoringSheet(workbook, sheetName, shiftLabel, rows, logoId) {
  const ws = workbook.addWorksheet(sheetName, {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  // Set column widths matching original Excel proportions
  ws.columns = KAIZEN_COLUMNS.map((col) => ({
    key: col.key,
    width: col.width,
  }));

  // Row 1: Title Banner (A1:R1)
  ws.mergeCells('A1:R1');
  const titleRow = ws.getRow(1);
  titleRow.height = 78;
  const titleCell = ws.getCell('A1');
  titleCell.value = `KAIZEN REQUEST MONITORING SHEET - ${shiftLabel}`;
  titleCell.font = { name: 'Calibri', size: 26, bold: true, color: { argb: 'FF111827' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  titleCell.border = THIN_BORDER;

  if (logoId !== null) {
    ws.addImage(logoId, {
      tl: { col: 0.15, row: 0.12 },
      ext: { width: 175, height: 62 },
      editAs: 'oneCell',
    });
  }

  // Row 2: 18 Column Headers
  const headerRow = ws.getRow(2);
  headerRow.height = 56;
  KAIZEN_COLUMNS.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
    cell.fill = HEADER_FILLS[col.group] || HEADER_FILLS.execution;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });

  // Ensure at least 15 blank rows if empty so exported template looks clean & printable
  const totalDataRows = Math.max(rows.length, 15);
  for (let i = 0; i < totalDataRows; i += 1) {
    const item = rows[i];
    const excelRow = ws.getRow(i + 3);
    excelRow.height = 36;

    KAIZEN_COLUMNS.forEach((col, idx) => {
      const cell = excelRow.getCell(idx + 1);
      cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF111827' } };
      cell.border = THIN_BORDER;

      const isCentered =
        col.type === 'date' ||
        col.type === 'number' ||
        col.key === 'controlNo' ||
        col.key === 'shift' ||
        col.key === 'plant' ||
        col.key === 'kaizenStatus';
      cell.alignment = {
        horizontal: isCentered ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };

      if (!item) {
        cell.value = null;
        return;
      }

      const raw = item[col.key];
      if (col.type === 'date') {
        cell.value = raw ? new Date(raw) : null;
        cell.numFmt = 'dd-mmm-yyyy';
      } else if (col.type === 'number') {
        cell.value = raw !== undefined && raw !== null ? Number(raw) : null;
      } else {
        cell.value = raw !== undefined && raw !== null && raw !== '' ? String(raw) : null;
      }
    });
  }
}

async function buildMonitoringWorkbookBuffer(records, options = {}) {
  const { shiftFilter } = options;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Kaizen Request Monitoring App';
  workbook.created = new Date();

  let logoId = null;
  if (fs.existsSync(LOGO_PATH)) {
    logoId = workbook.addImage({
      filename: LOGO_PATH,
      extension: 'jpeg',
    });
  }

  const yellowRows = records.filter((r) => r.shift === 'Yellow');
  const whiteRows = records.filter((r) => r.shift === 'White');

  if (!shiftFilter || shiftFilter === 'All' || shiftFilter === 'Yellow') {
    populateMonitoringSheet(workbook, 'Yellow shift', 'Yellow shift', yellowRows, logoId);
  }
  if (!shiftFilter || shiftFilter === 'All' || shiftFilter === 'White') {
    populateMonitoringSheet(workbook, 'White shift', 'White shift', whiteRows, logoId);
  }

  return workbook.xlsx.writeBuffer();
}

function extractCellValue(cell) {
  if (!cell || cell.value === null || cell.value === undefined) return null;
  const v = cell.value;
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if (v.result !== undefined) return v.result;
    if (Array.isArray(v.richText)) return v.richText.map((part) => part.text).join('');
    if (v.text !== undefined) return v.text;
  }
  return v;
}

async function parseMonitoringWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const parsedRecords = [];
  const parseErrors = [];

  for (const worksheet of workbook.worksheets) {
    const sheetLower = worksheet.name.toLowerCase();
    // Skip split print helper sheets if both full shift sheets are present
    if ((sheetLower === 'w-left' || sheetLower === 'w-right') && workbook.worksheets.length > 2) {
      continue;
    }

    const fallbackShift = sheetLower.includes('white') ? 'White' : 'Yellow';

    // Find header row (usually row 2, scan rows 1..5)
    let headerRowNumber = null;
    let colMapping = new Map();

    for (let r = 1; r <= Math.min(5, worksheet.rowCount); r += 1) {
      const row = worksheet.getRow(r);
      const candidateMap = new Map();
      row.eachCell((cell, colNumber) => {
        const val = extractCellValue(cell);
        const key = HEADER_TO_KEY_MAP.get(normalizeHeader(val));
        if (key) {
          candidateMap.set(colNumber, key);
        }
      });
      if (candidateMap.size >= 5) {
        headerRowNumber = r;
        colMapping = candidateMap;
        break;
      }
    }

    if (!headerRowNumber) {
      continue;
    }

    for (let r = headerRowNumber + 1; r <= worksheet.rowCount; r += 1) {
      const row = worksheet.getRow(r);
      const rawObj = {};
      let hasAnyValue = false;

      colMapping.forEach((fieldKey, colNumber) => {
        const val = extractCellValue(row.getCell(colNumber));
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          hasAnyValue = true;
          rawObj[fieldKey] = val;
        }
      });

      if (!hasAnyValue) continue;

      try {
        const controlNo = String(rawObj.controlNo || '').trim();
        const kaizenName = String(rawObj.kaizenName || '').trim();
        if (!controlNo || !kaizenName) {
          parseErrors.push({
            sheet: worksheet.name,
            row: r,
            message: 'Missing required Control No or Kaizen name',
          });
          continue;
        }

        const requestedDate = parseDateUTC(rawObj.requestedDate) || parseDateUTC(new Date());
        const shift = normalizeShift(rawObj.shift, fallbackShift);
        const qtyRaw = Number(rawObj.qty);
        const qty = Number.isFinite(qtyRaw) && qtyRaw >= 1 ? Math.round(qtyRaw) : 1;

        parsedRecords.push({
          controlNo,
          requestedDate,
          shift: SHIFT_OPTIONS.includes(shift) ? shift : fallbackShift,
          plant: String(rawObj.plant || 'General').trim(),
          requestingDeptLine: String(rawObj.requestingDeptLine || 'General').trim(),
          kaizenName,
          qty,
          requestedBy: String(rawObj.requestedBy || 'Unknown').trim(),
          contactNumber: rawObj.contactNumber !== undefined ? String(rawObj.contactNumber).trim() : '',
          kaizenPriorityPurpose:
            rawObj.kaizenPriorityPurpose !== undefined
              ? String(rawObj.kaizenPriorityPurpose).trim()
              : '',
          priorityRequiredDate: parseDateUTC(rawObj.priorityRequiredDate),
          startDate: parseDateUTC(rawObj.startDate),
          completionDate: parseDateUTC(rawObj.completionDate),
          carryoutBy: rawObj.carryoutBy !== undefined ? String(rawObj.carryoutBy).trim() : '',
          reasonForPending:
            rawObj.reasonForPending !== undefined ? String(rawObj.reasonForPending).trim() : '',
          countermeasure:
            rawObj.countermeasure !== undefined ? String(rawObj.countermeasure).trim() : '',
          kaizenStatus: normalizeStatus(rawObj.kaizenStatus),
          takenByRequestorName:
            rawObj.takenByRequestorName !== undefined
              ? String(rawObj.takenByRequestorName).trim()
              : '',
        });
      } catch (err) {
        parseErrors.push({
          sheet: worksheet.name,
          row: r,
          message: err.message,
        });
      }
    }
  }

  return { parsedRecords, parseErrors };
}

module.exports = {
  buildMonitoringWorkbookBuffer,
  parseMonitoringWorkbook,
};
