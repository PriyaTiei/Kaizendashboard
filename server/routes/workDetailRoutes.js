const express = require('express');
const ExcelJS = require('exceljs');
const Counter = require('../models/Counter');
const KaizenWorkDetail = require('../models/KaizenWorkDetail');
const {
  SHIFT_OPTIONS,
  STATUS_OPTIONS,
  DEFAULT_PLANT_SUGGESTIONS,
  DEFAULT_DEPT_SUGGESTIONS,
  DEFAULT_CARRYOUT_BY_SUGGESTIONS,
} = require('../config/constants');
const { parseDateUTC, getTodayUTC, formatDateISO } = require('../utils/dateUtils');
const {
  computeScheduleDerivedFields,
  computeSheetCalcBreakdown,
  computeCostTotals,
  toNonNegNumber,
} = require('../services/workDetailCalc');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Strictly Admin-only: GL users cannot view or modify this sheet
router.use(requireAuth, requireRole('admin'));

const COUNTER_ID = 'work_detail_slno';

const SORTABLE_FIELDS = new Set([
  'slNo',
  'shift',
  'plant',
  'lineDept',
  'requestedBy',
  'jobName',
  'qtyRequested',
  'requestDate',
  'startDate',
  'status',
  'handoverDate',
  'doneBy',
  'timeTakenDays',
  'totalVendorCost',
  'totalIhCost',
  'cr',
  'createdAt',
]);

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mergeUniqueCaseInsensitive(defaults, dbValues) {
  const seen = new Map();
  for (const val of [...defaults, ...dbValues]) {
    const trimmed = String(val || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }
  return Array.from(seen.values());
}

async function getMaxSlNo() {
  const top = await KaizenWorkDetail.findOne().sort({ slNo: -1 }).select('slNo').lean();
  return top?.slNo || 0;
}

async function previewNextSlNo() {
  const [counter, maxSl] = await Promise.all([
    Counter.findById(COUNTER_ID).lean(),
    getMaxSlNo(),
  ]);
  return Math.max(counter?.seq || 0, maxSl) + 1;
}

async function allocateNextSlNo() {
  const maxSl = await getMaxSlNo();
  await Counter.updateOne(
    { _id: COUNTER_ID },
    { $max: { seq: maxSl } },
    { upsert: true }
  );

  for (let i = 0; i < 15; i += 1) {
    const updated = await Counter.findOneAndUpdate(
      { _id: COUNTER_ID },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    ).lean();
    const exists = await KaizenWorkDetail.exists({ slNo: updated.seq });
    if (!exists) return updated.seq;
  }
  throw new Error('Unable to allocate next Sl No.');
}

const STRING_FIELDS = [
  'shift',
  'plant',
  'lineDept',
  'requestedBy',
  'jobName',
  'status',
  'doneBy',
  'reasonForPending',
  'countermeasure',
];

const COST_INPUT_FIELDS = [
  'vendorMaterialCost',
  'vendorLabourCost',
  'vendorPowerCost',
  'vendorTransportationCost',
  'ihMaterialCost',
  'ihLabourCost',
  'ihConsumablesCost',
  'ihPowerCost',
];

function sanitizeWorkDetailPayload(body, { partial = false, existing = null } = {}) {
  const payload = {};

  for (const field of STRING_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field] === null ? '' : String(body[field]).trim();
    }
  }

  for (const dateField of ['requestDate', 'startDate', 'handoverDate']) {
    if (body[dateField] !== undefined) {
      const parsed = parseDateUTC(body[dateField]);
      if (dateField === 'requestDate' && !parsed) {
        throw new Error('Request date is required and must be a valid date');
      }
      payload[dateField] = parsed;
    }
  }

  if (body.qtyRequested !== undefined) {
    const qtyNum = Number(body.qtyRequested);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      throw new Error('Quantity requested must be a whole number >= 1');
    }
    payload.qtyRequested = qtyNum;
  } else if (!partial) {
    payload.qtyRequested = 1;
  }

  if (!partial && !payload.status) {
    payload.status = 'Pending';
  }

  let vendorFormula = null;
  if (body.vendorCalc && typeof body.vendorCalc === 'object') {
    vendorFormula = computeSheetCalcBreakdown(body.vendorCalc, 350);
    payload.vendorCalc = vendorFormula.inputs;
  }

  let ihFormula = null;
  if (body.ihCalc && typeof body.ihCalc === 'object') {
    ihFormula = computeSheetCalcBreakdown(body.ihCalc, 300);
    payload.ihCalc = ihFormula.inputs;
  }

  // Merge dates with existing record on partial updates to recalculate Month/Week/Year/TimeTaken
  const effectiveRequestDate =
    payload.requestDate !== undefined ? payload.requestDate : existing?.requestDate || null;
  const effectiveStartDate =
    payload.startDate !== undefined ? payload.startDate : existing?.startDate || null;
  const effectiveHandoverDate =
    payload.handoverDate !== undefined ? payload.handoverDate : existing?.handoverDate || null;

  if (effectiveRequestDate) {
    const derived = computeScheduleDerivedFields(
      effectiveRequestDate,
      effectiveStartDate,
      effectiveHandoverDate
    );
    payload.month = derived.month;
    payload.weekNo = derived.weekNo;
    payload.year = derived.year;
    payload.timeTakenDays = derived.timeTakenDays;
  }

  // Merge cost fields with existing record (applying Tab 2/3 formulas when not explicitly overridden)
  const mergedCosts = {};
  let hasCostUpdate = Boolean(vendorFormula || ihFormula);
  for (const field of COST_INPUT_FIELDS) {
    if (body[field] !== undefined) {
      hasCostUpdate = true;
      mergedCosts[field] = toNonNegNumber(body[field], 0);
    } else if (existing && existing[field] !== undefined) {
      mergedCosts[field] = toNonNegNumber(existing[field], 0);
    } else {
      mergedCosts[field] = 0;
    }
  }

  if (vendorFormula) {
    if (body.vendorMaterialCost === undefined && vendorFormula.volumeCumm > 0) {
      mergedCosts.vendorMaterialCost = vendorFormula.materialCost;
    }
    if (body.vendorLabourCost === undefined && vendorFormula.inputs.workingHours > 0) {
      mergedCosts.vendorLabourCost = vendorFormula.labourCost;
    }
  }
  if (ihFormula) {
    if (body.ihMaterialCost === undefined && ihFormula.volumeCumm > 0) {
      mergedCosts.ihMaterialCost = ihFormula.materialCost;
    }
    if (body.ihLabourCost === undefined && ihFormula.inputs.workingHours > 0) {
      mergedCosts.ihLabourCost = ihFormula.labourCost;
    }
  }

  if (!partial || hasCostUpdate) {
    Object.assign(payload, computeCostTotals(mergedCosts));
  }

  return payload;
}

function buildFilterQuery(query) {
  const filter = {};

  if (query.shift && query.shift !== 'All') {
    filter.shift = query.shift;
  }
  if (query.status && query.status !== 'All') {
    filter.status = query.status;
  }
  if (query.plant && query.plant !== 'All') {
    filter.plant = query.plant;
  }
  if (query.year && query.year !== 'All') {
    const yr = Number(query.year);
    if (Number.isInteger(yr)) filter.year = yr;
  }
  if (query.month && query.month !== 'All') {
    const mo = Number(query.month);
    if (Number.isInteger(mo)) filter.month = mo;
  }

  if (query.dateFrom || query.dateTo) {
    filter.requestDate = {};
    if (query.dateFrom) {
      const from = parseDateUTC(query.dateFrom);
      if (from) filter.requestDate.$gte = from;
    }
    if (query.dateTo) {
      const to = parseDateUTC(query.dateTo);
      if (to) {
        filter.requestDate.$lte = new Date(to.getTime() + 86400000 - 1);
      }
    }
    if (Object.keys(filter.requestDate).length === 0) {
      delete filter.requestDate;
    }
  }

  if (query.search && String(query.search).trim()) {
    const trimmed = String(query.search).trim();
    const rx = new RegExp(escapeRegex(trimmed), 'i');
    const orList = [
      { plant: rx },
      { lineDept: rx },
      { requestedBy: rx },
      { jobName: rx },
      { doneBy: rx },
      { reasonForPending: rx },
      { countermeasure: rx },
    ];
    if (/^\d+$/.test(trimmed)) {
      orList.push({ slNo: Number(trimmed) });
    }
    filter.$or = orList;
  }

  return filter;
}

function handleError(err, res) {
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate Sl No. conflict. Please retry.' });
  }
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join('; ') });
  }
  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid record identifier' });
  }
  return res.status(400).json({ error: err.message || 'Request failed' });
}

// GET /api/work-details/options
router.get('/options', async (req, res, next) => {
  try {
    const [plants, lineDepts, doneBy, years] = await Promise.all([
      KaizenWorkDetail.distinct('plant'),
      KaizenWorkDetail.distinct('lineDept'),
      KaizenWorkDetail.distinct('doneBy'),
      KaizenWorkDetail.distinct('year'),
    ]);

    res.json({
      shifts: SHIFT_OPTIONS,
      statuses: STATUS_OPTIONS,
      plants: mergeUniqueCaseInsensitive(DEFAULT_PLANT_SUGGESTIONS, plants),
      lineDepts: mergeUniqueCaseInsensitive(DEFAULT_DEPT_SUGGESTIONS, lineDepts),
      doneBy: mergeUniqueCaseInsensitive(DEFAULT_CARRYOUT_BY_SUGGESTIONS, doneBy),
      years: years.filter((y) => Number.isInteger(y)).sort((a, b) => b - a),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/work-details/next-sl-no
router.get('/next-sl-no', async (req, res, next) => {
  try {
    const slNo = await previewNextSlNo();
    res.json({ slNo });
  } catch (err) {
    next(err);
  }
});

// POST /api/work-details/calculate - Backend Tab 2 (VENDOR.), Tab 3 (INHOUSE), Schedule & CR calculation engine
router.post('/calculate', (req, res) => {
  try {
    const body = req.body || {};
    const requestDate = body.requestDate ? parseDateUTC(body.requestDate) : null;
    const startDate = body.startDate ? parseDateUTC(body.startDate) : null;
    const handoverDate = body.handoverDate ? parseDateUTC(body.handoverDate) : null;

    const schedule = requestDate
      ? computeScheduleDerivedFields(requestDate, startDate, handoverDate)
      : { month: null, weekNo: null, year: null, timeTakenDays: null };

    const vendorFormula = computeSheetCalcBreakdown(body.vendorCalc || {}, 350);
    const ihFormula = computeSheetCalcBreakdown(body.ihCalc || {}, 300);

    const applyMode = String(body.applyMode || 'none');
    const costInput = {
      vendorMaterialCost: toNonNegNumber(body.vendorMaterialCost, 0),
      vendorLabourCost: toNonNegNumber(body.vendorLabourCost, 0),
      vendorPowerCost: toNonNegNumber(body.vendorPowerCost, 0),
      vendorTransportationCost: toNonNegNumber(body.vendorTransportationCost, 0),
      ihMaterialCost: toNonNegNumber(body.ihMaterialCost, 0),
      ihLabourCost: toNonNegNumber(body.ihLabourCost, 0),
      ihConsumablesCost: toNonNegNumber(body.ihConsumablesCost, 0),
      ihPowerCost: toNonNegNumber(body.ihPowerCost, 0),
    };

    if (applyMode === 'vendor-material' || applyMode === 'vendor-all' || applyMode === 'all') {
      costInput.vendorMaterialCost = vendorFormula.materialCost;
    }
    if (applyMode === 'vendor-labour' || applyMode === 'vendor-all' || applyMode === 'all') {
      costInput.vendorLabourCost = vendorFormula.labourCost;
    }
    if (applyMode === 'ih-material' || applyMode === 'ih-all' || applyMode === 'all') {
      costInput.ihMaterialCost = ihFormula.materialCost;
    }
    if (applyMode === 'ih-labour' || applyMode === 'ih-all' || applyMode === 'all') {
      costInput.ihLabourCost = ihFormula.labourCost;
    }

    const totals = computeCostTotals(costInput);
    const savingsPct =
      totals.totalVendorCost > 0
        ? Math.round((totals.cr / totals.totalVendorCost) * 1000) / 10
        : 0;

    return res.json({
      schedule,
      vendorFormula,
      ihFormula,
      totals,
      savingsPct,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Calculation failed' });
  }
});

// GET /api/work-details/stats
router.get('/stats', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const shiftBaseFilter = { ...filter };
    delete shiftBaseFilter.shift;

    const [totalsAgg, yellowCount, whiteCount] = await Promise.all([
      KaizenWorkDetail.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalQty: { $sum: '$qtyRequested' },
            totalVendorCost: { $sum: '$totalVendorCost' },
            totalIhCost: { $sum: '$totalIhCost' },
            totalCr: { $sum: '$cr' },
          },
        },
      ]),
      KaizenWorkDetail.countDocuments({ ...shiftBaseFilter, shift: 'Yellow' }),
      KaizenWorkDetail.countDocuments({ ...shiftBaseFilter, shift: 'White' }),
    ]);

    const agg = totalsAgg[0] || {
      count: 0,
      totalQty: 0,
      totalVendorCost: 0,
      totalIhCost: 0,
      totalCr: 0,
    };
    const savingsPct =
      agg.totalVendorCost > 0
        ? Math.round((agg.totalCr / agg.totalVendorCost) * 1000) / 10
        : 0;

    res.json({
      total: agg.count,
      totalQty: agg.totalQty,
      totalVendorCost: Math.round(agg.totalVendorCost * 100) / 100,
      totalIhCost: Math.round(agg.totalIhCost * 100) / 100,
      totalCr: Math.round(agg.totalCr * 100) / 100,
      savingsPct,
      shifts: {
        All: yellowCount + whiteCount,
        Yellow: yellowCount,
        White: whiteCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/work-details/analytics - Aggregated graph series for Work Details Dashboard
router.get('/analytics', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const shiftBaseFilter = { ...filter };
    delete shiftBaseFilter.shift;

    const [
      summaryAgg,
      yellowCount,
      whiteCount,
      byMonthAgg,
      byPlantAgg,
      byDoerAgg,
      byStatusAgg,
    ] = await Promise.all([
      KaizenWorkDetail.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            totalQty: { $sum: '$qtyRequested' },
            totalVendorCost: { $sum: '$totalVendorCost' },
            totalIhCost: { $sum: '$totalIhCost' },
            totalCr: { $sum: '$cr' },
            avgTimeTakenDays: { $avg: '$timeTakenDays' },
            vendorMaterial: { $sum: '$vendorMaterialCost' },
            vendorLabour: { $sum: '$vendorLabourCost' },
            vendorPower: { $sum: '$vendorPowerCost' },
            vendorTransportation: { $sum: '$vendorTransportationCost' },
            ihMaterial: { $sum: '$ihMaterialCost' },
            ihLabour: { $sum: '$ihLabourCost' },
            ihConsumables: { $sum: '$ihConsumablesCost' },
            ihPower: { $sum: '$ihPowerCost' },
          },
        },
      ]),
      KaizenWorkDetail.countDocuments({ ...shiftBaseFilter, shift: 'Yellow' }),
      KaizenWorkDetail.countDocuments({ ...shiftBaseFilter, shift: 'White' }),
      KaizenWorkDetail.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$requestDate' } },
            count: { $sum: 1 },
            qty: { $sum: '$qtyRequested' },
            totalVendorCost: { $sum: '$totalVendorCost' },
            totalIhCost: { $sum: '$totalIhCost' },
            cr: { $sum: '$cr' },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 18 },
      ]),
      KaizenWorkDetail.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$plant',
            count: { $sum: 1 },
            qty: { $sum: '$qtyRequested' },
            totalVendorCost: { $sum: '$totalVendorCost' },
            totalIhCost: { $sum: '$totalIhCost' },
            cr: { $sum: '$cr' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      KaizenWorkDetail.aggregate([
        { $match: { ...filter, doneBy: { $nin: ['', null] } } },
        {
          $group: {
            _id: '$doneBy',
            count: { $sum: 1 },
            qty: { $sum: '$qtyRequested' },
            cr: { $sum: '$cr' },
            avgDays: { $avg: '$timeTakenDays' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      KaizenWorkDetail.aggregate([
        { $match: filter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const s = summaryAgg[0] || {};
    const round = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const totalVendorCost = round(s.totalVendorCost);
    const totalIhCost = round(s.totalIhCost);
    const totalCr = round(s.totalCr);
    const savingsPct =
      totalVendorCost > 0 ? Math.round((totalCr / totalVendorCost) * 1000) / 10 : 0;

    const statusCounts = {
      Pending: 0,
      'In Progress': 0,
      Completed: 0,
      'On Hold': 0,
      Cancelled: 0,
    };
    for (const row of byStatusAgg) {
      if (row._id && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
        statusCounts[row._id] = row.count;
      }
    }

    res.json({
      summary: {
        total: s.total || 0,
        totalQty: s.totalQty || 0,
        totalVendorCost,
        totalIhCost,
        totalCr,
        savingsPct,
        avgTimeTakenDays: s.avgTimeTakenDays ? Math.round(s.avgTimeTakenDays * 10) / 10 : 0,
        shifts: {
          All: yellowCount + whiteCount,
          Yellow: yellowCount,
          White: whiteCount,
        },
        statuses: statusCounts,
      },
      costBreakdown: {
        vendor: {
          material: round(s.vendorMaterial),
          labour: round(s.vendorLabour),
          power: round(s.vendorPower),
          transportation: round(s.vendorTransportation),
          total: totalVendorCost,
        },
        ih: {
          material: round(s.ihMaterial),
          labour: round(s.ihLabour),
          consumables: round(s.ihConsumables),
          power: round(s.ihPower),
          total: totalIhCost,
        },
      },
      byMonth: byMonthAgg.map((m) => ({
        month: m._id,
        count: m.count,
        qty: m.qty,
        totalVendorCost: round(m.totalVendorCost),
        totalIhCost: round(m.totalIhCost),
        cr: round(m.cr),
      })),
      byPlant: byPlantAgg.map((p) => ({
        plant: p._id || 'Unspecified',
        count: p.count,
        qty: p.qty,
        totalVendorCost: round(p.totalVendorCost),
        totalIhCost: round(p.totalIhCost),
        cr: round(p.cr),
      })),
      byDoer: byDoerAgg.map((d) => ({
        doneBy: d._id,
        count: d.count,
        qty: d.qty,
        cr: round(d.cr),
        avgDays: d.avgDays ? Math.round(d.avgDays * 10) / 10 : 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/work-details/export - Export matching records + VENDOR. & INHOUSE formula reference tabs
router.get('/export', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const records = await KaizenWorkDetail.find(filter)
      .sort({ slNo: 1 })
      .lean();

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Kaizen Monitoring App';
    wb.created = new Date();

    const ws = wb.addWorksheet('Data', {
      views: [{ state: 'frozen', ySplit: 3, xSplit: 1 }],
    });

    const headers = [
      'Sl No.',
      'SHIFT',
      'Plant',
      'Line/dept',
      'Kaizen requested by (Name)',
      'Job Name',
      'Quantity requested',
      'Request date',
      'Start Date',
      'Month',
      'Week No.',
      'Year',
      'Status',
      'Handover date',
      'Kaizen requested done by',
      'Time taken (in days)',
      'Reason for pending',
      'Counter measure',
      'Vendor Material Cost',
      'Vendor Labour Cost',
      'Vendor Power Cost',
      'Vendor Transporation Cost',
      'Total vendor cost',
      'IH Material Cost',
      'IH Labour Cost',
      'IH Consumables Cost',
      'IH Power Cost',
      'Total IH Cost',
      'CR',
    ];

    ws.mergeCells('B2:AC2');
    const banner = ws.getCell('B2');
    banner.value = 'KAIZEN WORK DETAILS & COST REDUCTION LOG';
    banner.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF111827' } };
    banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC000' } };
    banner.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 28;

    const headerRow = ws.getRow(3);
    headerRow.height = 38;
    headers.forEach((lbl, idx) => {
      const cell = headerRow.getCell(idx + 2); // Start at Col B matching original workbook
      cell.value = lbl;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF1F2937' } },
        left: { style: 'thin', color: { argb: 'FF1F2937' } },
        bottom: { style: 'thin', color: { argb: 'FF1F2937' } },
        right: { style: 'thin', color: { argb: 'FF1F2937' } },
      };
    });

    const colWidths = [
      4, 8, 9, 10, 18, 18, 30, 10, 13, 13, 8, 9, 8, 13, 13, 18, 12, 22, 22,
      14, 14, 14, 15, 15, 14, 14, 14, 14, 15, 14,
    ];
    colWidths.forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });

    const currencyFmt = '₹#,##0.00;-"₹"#,##0.00;"-"';
    records.forEach((rec, i) => {
      const rNum = i + 4;
      const row = ws.getRow(rNum);
      row.height = 22;

      const vals = [
        rec.slNo,
        rec.shift,
        rec.plant,
        rec.lineDept,
        rec.requestedBy,
        rec.jobName,
        rec.qtyRequested,
        rec.requestDate ? new Date(rec.requestDate) : null,
        rec.startDate ? new Date(rec.startDate) : null,
        { formula: `IF(I${rNum}="","",MONTH(I${rNum}))`, result: rec.month },
        { formula: `IF(I${rNum}="","",WEEKNUM(I${rNum}))`, result: rec.weekNo },
        { formula: `IF(I${rNum}="","",YEAR(I${rNum}))`, result: rec.year },
        rec.status,
        rec.handoverDate ? new Date(rec.handoverDate) : null,
        rec.doneBy || '',
        rec.timeTakenDays ?? null,
        rec.reasonForPending || '',
        rec.countermeasure || '',
        rec.vendorMaterialCost || 0,
        rec.vendorLabourCost || 0,
        rec.vendorPowerCost || 0,
        rec.vendorTransportationCost || 0,
        { formula: `SUM(T${rNum}:W${rNum})`, result: rec.totalVendorCost || 0 },
        rec.ihMaterialCost || 0,
        rec.ihLabourCost || 0,
        rec.ihConsumablesCost || 0,
        rec.ihPowerCost || 0,
        { formula: `SUM(Y${rNum}:AB${rNum})`, result: rec.totalIhCost || 0 },
        { formula: `X${rNum}-AC${rNum}`, result: rec.cr || 0 },
      ];

      vals.forEach((v, idx) => {
        const colIdx = idx + 2;
        const cell = row.getCell(colIdx);
        cell.value = v;
        cell.font = { name: 'Calibri', size: 10 };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        };
        if (colIdx === 9 || colIdx === 10 || colIdx === 15) {
          cell.numFmt = 'dd-mmm-yyyy';
        }
        if (colIdx >= 20) {
          cell.numFmt = currencyFmt;
        }
      });
    });

    // Add VENDOR. & INHOUSE reference calculator sheets
    const addCalcTab = (name, opRate, defPower, defConsumable) => {
      const sheet = wb.addWorksheet(name);
      sheet.getCell('C1').value = `${name} COST CALCULATION`;
      sheet.getCell('C1').font = { bold: true, size: 13 };
      const rows = [
        [3, 'Length', 100, 'mm', 'Working time', 0.5, 'Hour'],
        [4, 'Breadth', 100, 'mm', 'Cost of Operator', { formula: `I3*${opRate}` }, 'Rs'],
        [5, 'Thickness', 1.6, 'mm', '', null, ''],
        [6, '', null, '', 'Power Cost', defPower, 'Rs'],
        [7, 'Volume', { formula: 'D3*D4*D5' }, 'cumm', '', null, ''],
        [8, 'Volume', { formula: 'D7/10^9' }, 'cum', 'Consumable cost', defConsumable, 'Rs'],
        [9, 'Density', 7850, 'Kg/cum', '', null, ''],
        [11, 'Weight', { formula: 'D9*D8' }, 'Kg', '', null, ''],
        [14, 'Cost', { formula: 'D11*100' }, 'Rs', '', null, ''],
      ];
      rows.forEach(([r, c3, c4, c5, c8, c9, c10]) => {
        const row = sheet.getRow(r);
        if (c3) row.getCell(3).value = c3;
        if (c4 !== null) row.getCell(4).value = c4;
        if (c5) row.getCell(5).value = c5;
        if (c8) row.getCell(8).value = c8;
        if (c9 !== null) row.getCell(9).value = c9;
        if (c10) row.getCell(10).value = c10;
      });
      sheet.getCell('L3').value = 'Total Cost in rs';
      sheet.getCell('M3').value = { formula: 'I4+D14+I6+I8' };
    };
    addCalcTab('VENDOR.', 350, 50, 20);
    addCalcTab('INHOUSE', 300, 10, 10);

    const buffer = await wb.xlsx.writeBuffer();
    const todayStr = formatDateISO(getTodayUTC());
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Kaizen_Work_Details_CR_${todayStr}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return next(err);
  }
});

// GET /api/work-details
router.get('/', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const sortBy = SORTABLE_FIELDS.has(req.query.sortBy) ? req.query.sortBy : 'slNo';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const page = Math.max(1, Number(req.query.page) || 1);
    const rawLimit = Number(req.query.limit);
    const limit = rawLimit === 0 ? 0 : Math.min(500, Math.max(1, rawLimit || 50));
    const skip = limit === 0 ? 0 : (page - 1) * limit;

    const sortObj = { [sortBy]: sortDir, slNo: sortDir };
    const findQuery = KaizenWorkDetail.find(filter).sort(sortObj);
    if (limit > 0) {
      findQuery.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([
      findQuery.lean(),
      KaizenWorkDetail.countDocuments(filter),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit: limit === 0 ? total : limit,
        total,
        totalPages: limit === 0 ? 1 : Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/work-details
router.post('/', async (req, res) => {
  try {
    const payload = sanitizeWorkDetailPayload(req.body, { partial: false });
    payload.slNo = await allocateNextSlNo();
    const created = await KaizenWorkDetail.create(payload);
    return res.status(201).json(created);
  } catch (err) {
    return handleError(err, res);
  }
});

// PUT /api/work-details/:id
router.put('/:id', async (req, res) => {
  try {
    const existing = await KaizenWorkDetail.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Work detail record not found' });
    }
    const payload = sanitizeWorkDetailPayload(req.body, { partial: false, existing });
    const updated = await KaizenWorkDetail.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    return res.json(updated);
  } catch (err) {
    return handleError(err, res);
  }
});

// PATCH /api/work-details/:id
router.patch('/:id', async (req, res) => {
  try {
    const existing = await KaizenWorkDetail.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Work detail record not found' });
    }
    const payload = sanitizeWorkDetailPayload(req.body, { partial: true, existing });
    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update' });
    }
    const updated = await KaizenWorkDetail.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    return res.json(updated);
  } catch (err) {
    return handleError(err, res);
  }
});

// DELETE /api/work-details/:id
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await KaizenWorkDetail.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Work detail record not found' });
    }
    return res.json({ deleted: true, id: req.params.id, slNo: deleted.slNo });
  } catch (err) {
    return handleError(err, res);
  }
});

module.exports = router;
