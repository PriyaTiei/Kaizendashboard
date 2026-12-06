const path = require('path');
const dotenv = require('dotenv');
const ExcelJS = require('exceljs');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const { connectDB } = require('../config/db');
const Counter = require('../models/Counter');
const KaizenWorkDetail = require('../models/KaizenWorkDetail');
const { STATUS_OPTIONS } = require('../config/constants');
const { parseDateUTC } = require('../utils/dateUtils');
const {
  computeScheduleDerivedFields,
  computeCostTotals,
} = require('../services/workDetailCalc');

const DEFAULT_XLSX_PATH = path.join(
  __dirname,
  '..',
  '..',
  '20250102_5Y_MES_Kaizens entry sheet-1.xlsx'
);

function getCellValue(cell) {
  if (!cell) return null;
  if (cell.formula || cell.sharedFormula) {
    if (cell.result && typeof cell.result === 'object' && cell.result.error) {
      return null;
    }
    return cell.result ?? null;
  }
  const val = cell.value;
  if (val && typeof val === 'object' && val.richText) {
    return val.richText.map((t) => t.text).join('');
  }
  return val ?? null;
}

function normalizeShift(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return s.startsWith('w') ? 'White' : 'Yellow';
}

function normalizeStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'Completed';
  const exact = STATUS_OPTIONS.find((opt) => opt.toLowerCase() === s);
  if (exact) return exact;
  if (s.includes('comp') || s.includes('done')) return 'Completed';
  if (s.includes('prog')) return 'In Progress';
  if (s.includes('hold')) return 'On Hold';
  if (s.includes('cancel')) return 'Cancelled';
  return 'Pending';
}

function toNum(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

async function importFromExcel(filePath = DEFAULT_XLSX_PATH, { replace = false } = {}) {
  await connectDB();

  const existingCount = await KaizenWorkDetail.countDocuments();
  if (existingCount > 0 && !replace) {
    console.log(
      `[ImportWorkDetails] Collection already has ${existingCount} record(s). Use "--replace" to clear and re-import.`
    );
    return { skipped: true, existingCount };
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet('Data');
  if (!ws) {
    throw new Error('Worksheet "Data" not found in workbook');
  }

  const docs = [];
  let seq = 0;

  for (let r = 4; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const jobNameRaw = getCellValue(row.getCell(7));
    const requestDateRaw = getCellValue(row.getCell(9));

    // Skip blank pre-numbered template rows (rows 730-828)
    if (!jobNameRaw || !requestDateRaw) {
      continue;
    }

    const requestDate = parseDateUTC(requestDateRaw);
    if (!requestDate) continue;

    const startDate = parseDateUTC(getCellValue(row.getCell(10)));
    const handoverDate = parseDateUTC(getCellValue(row.getCell(15)));
    const derived = computeScheduleDerivedFields(requestDate, startDate, handoverDate);

    const costs = computeCostTotals({
      vendorMaterialCost: toNum(getCellValue(row.getCell(20)), 0),
      vendorLabourCost: toNum(getCellValue(row.getCell(21)), 0),
      vendorPowerCost: toNum(getCellValue(row.getCell(22)), 0),
      vendorTransportationCost: toNum(getCellValue(row.getCell(23)), 0),
      ihMaterialCost: toNum(getCellValue(row.getCell(25)), 0),
      ihLabourCost: toNum(getCellValue(row.getCell(26)), 0),
      ihConsumablesCost: toNum(getCellValue(row.getCell(27)), 0),
      ihPowerCost: toNum(getCellValue(row.getCell(28)), 0),
    });

    seq += 1;
    const qtyNum = Math.max(1, Math.round(toNum(getCellValue(row.getCell(8)), 1)));

    docs.push({
      slNo: seq,
      shift: normalizeShift(getCellValue(row.getCell(3))),
      plant: String(getCellValue(row.getCell(4)) || '').trim(),
      lineDept: String(getCellValue(row.getCell(5)) || '').trim(),
      requestedBy: String(getCellValue(row.getCell(6)) || '').trim(),
      jobName: String(jobNameRaw).trim(),
      qtyRequested: qtyNum,
      requestDate,
      startDate,
      month: derived.month,
      weekNo: derived.weekNo,
      year: derived.year,
      status: normalizeStatus(getCellValue(row.getCell(14))),
      handoverDate,
      doneBy: String(getCellValue(row.getCell(16)) || '').trim(),
      timeTakenDays: derived.timeTakenDays,
      reasonForPending: String(getCellValue(row.getCell(18)) || '').trim(),
      countermeasure: String(getCellValue(row.getCell(19)) || '').trim(),
      vendorCalc: { operatorRatePerHr: 350 },
      ihCalc: { operatorRatePerHr: 300 },
      ...costs,
      importSource: path.basename(filePath),
    });
  }

  if (replace && existingCount > 0) {
    await KaizenWorkDetail.deleteMany({});
  }

  if (docs.length > 0) {
    await KaizenWorkDetail.insertMany(docs, { ordered: true });
  }

  await Counter.updateOne(
    { _id: 'work_detail_slno' },
    { $set: { seq } },
    { upsert: true }
  );

  console.log(`[ImportWorkDetails] Imported ${docs.length} record(s) into kaizen_work_details.`);
  return { imported: docs.length };
}

if (require.main === module) {
  const replace = process.argv.includes('--replace');
  importFromExcel(DEFAULT_XLSX_PATH, { replace })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[ImportWorkDetails] Failed:', err);
      process.exit(1);
    });
}

module.exports = { importFromExcel };
