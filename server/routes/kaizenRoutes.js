const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const KaizenRequest = require('../models/KaizenRequest');
const {
  KAIZEN_COLUMNS,
  GL_EDITABLE_FIELDS,
  ADMIN_EDITABLE_FIELDS,
  SHIFT_OPTIONS,
  STATUS_OPTIONS,
  DEFAULT_PLANT_SUGGESTIONS,
  DEFAULT_DEPT_SUGGESTIONS,
  DEFAULT_PRIORITY_PURPOSES,
  DEFAULT_CARRYOUT_BY_SUGGESTIONS,
} = require('../config/constants');
const { parseDateUTC, getTodayUTC, formatDateISO } = require('../utils/dateUtils');
const {
  buildMonitoringWorkbookBuffer,
  parseMonitoringWorkbook,
} = require('../services/excelService');
const {
  previewNextControlNo,
  allocateNextControlNo,
  syncCounterAfterDelete,
} = require('../services/controlNoService');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

const GL_FIELD_SET = new Set(GL_EDITABLE_FIELDS);
const ADMIN_FIELD_SET = new Set(ADMIN_EDITABLE_FIELDS);

function checkRoleFieldPermissions(user, payloadKeys) {
  if (!user) return 'Authentication required.';
  if (user.role === 'admin') {
    const disallowed = payloadKeys.filter((k) => GL_FIELD_SET.has(k));
    if (disallowed.length > 0) {
      return 'Admin (TNGA Dept) can only edit orange and white fields. Gray Requestor fields can only be edited by GL.';
    }
    return null;
  }
  const disallowed = payloadKeys.filter((k) => ADMIN_FIELD_SET.has(k));
  if (disallowed.length > 0) {
    return 'GL can only edit gray Requestor fields. Orange and white fields are updated by TNGA Dept (Admin).';
  }
  return null;
}

function checkCancelledPermission(user, existingStatus, nextStatus) {
  if (user && user.role === 'admin') {
    return null;
  }
  if (nextStatus === 'Cancelled' && existingStatus !== 'Cancelled') {
    return 'Only Admin can set Kaizen status to "Cancelled".';
  }
  if (existingStatus === 'Cancelled' && nextStatus !== undefined && nextStatus !== 'Cancelled') {
    return 'Only Admin can change the status of a "Cancelled" entry.';
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok =
      file.originalname.toLowerCase().endsWith('.xlsx') ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    if (!ok) {
      return cb(new Error('Only .xlsx Excel files are supported'));
    }
    return cb(null, true);
  },
});

const DRAWINGS_DIR = path.join(__dirname, '..', 'uploads', 'drawings');
fs.mkdirSync(DRAWINGS_DIR, { recursive: true });

const ALLOWED_IMAGE_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

function deleteDrawingFile(filename) {
  if (!filename) return;
  const safeName = path.basename(filename);
  const fullPath = path.join(DRAWINGS_DIR, safeName);
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // ignore cleanup errors
  }
}

const uploadDrawing = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME[file.mimetype]) {
      return cb(new Error('Only PNG, JPG, or WEBP drawing images (max 8 MB) are allowed'));
    }
    return cb(null, true);
  },
});

const DATE_FIELDS = new Set([
  'requestedDate',
  'priorityRequiredDate',
  'startDate',
  'completionDate',
  'auditDate',
  'receiverDate',
]);

const STRING_FIELDS = [
  'shift',
  'plant',
  'requestingDeptLine',
  'kaizenName',
  'requestedBy',
  'contactNumber',
  'kaizenPriorityPurpose',
  'carryoutBy',
  'reasonForPending',
  'countermeasure',
  'kaizenStatus',
  'takenByRequestorName',
  'requestDeptSlNo',
  'priorityCategory',
  'machine',
  'material',
  'thickness',
  'purposeDetail',
  'gapPointSlNo',
  'reworkReason',
  'reworkTl',
  'reworkGl',
  'totalWorkTime',
  'doneBySign',
  'drawingCheckedTl',
  'drawingCheckedGl',
  'receiverSign',
];

const PILLAR_CODES = new Set([
  '4S', 'APM', 'TRM', 'STW', 'LPM', 'DPM', 'OM', 'QPM', 'CaPM', 'CPM', 'SH', 'EI',
]);

const SORTABLE_FIELDS = new Set([
  ...KAIZEN_COLUMNS.map((c) => c.key),
  'createdAt',
  'updatedAt',
]);

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeKaizenPayload(body, { partial = false } = {}) {
  const payload = {};

  for (const field of STRING_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field] === null ? '' : String(body[field]).trim();
    }
  }

  for (const dateField of DATE_FIELDS) {
    if (body[dateField] !== undefined) {
      const parsed = parseDateUTC(body[dateField]);
      if (dateField === 'requestedDate' && !parsed) {
        throw new Error('Requested Date is required and must be a valid date');
      }
      payload[dateField] = parsed;
    }
  }

  if (body.qty !== undefined) {
    const qtyNum = Number(body.qty);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      throw new Error('Qty must be a whole number greater than or equal to 1');
    }
    payload.qty = qtyNum;
  } else if (!partial) {
    payload.qty = 1;
  }

  if (!partial && !payload.kaizenStatus) {
    payload.kaizenStatus = 'Pending';
  }

  if (Array.isArray(body.pillarTags)) {
    payload.pillarTags = body.pillarTags
      .map((t) => String(t || '').trim())
      .filter((t) => PILLAR_CODES.has(t));
  }

  if (Array.isArray(body.dayLogs)) {
    payload.dayLogs = body.dayLogs.slice(0, 4).map((entry, idx) => ({
      day: Number(entry?.day) || idx + 1,
      startDate: String(entry?.startDate || '').trim(),
      completeDate: String(entry?.completeDate || '').trim(),
      startTime: String(entry?.startTime || '').trim(),
      completeTime: String(entry?.completeTime || '').trim(),
      totalTime: String(entry?.totalTime || '').trim(),
    }));
  }

  if (body.estimation && typeof body.estimation === 'object') {
    payload.estimation = {
      materialCost: String(body.estimation.materialCost || '').trim(),
      manHrsCost: String(body.estimation.manHrsCost || '').trim(),
      process: String(body.estimation.process || '').trim(),
      machineCost: String(body.estimation.machineCost || '').trim(),
      finalCost: String(body.estimation.finalCost || '').trim(),
    };
  }

  if (body.qualityConfirmation && typeof body.qualityConfirmation === 'object') {
    payload.qualityConfirmation = {
      dimension: String(body.qualityConfirmation.dimension || '').trim(),
      painting: String(body.qualityConfirmation.painting || '').trim(),
      checkedByTl: String(body.qualityConfirmation.checkedByTl || '').trim(),
      verifiedByGl: String(body.qualityConfirmation.verifiedByGl || '').trim(),
    };
  }

  return payload;
}

function buildFilterQuery(query) {
  const filter = {};

  if (query.shift && query.shift !== 'All') {
    filter.shift = query.shift;
  }

  if (query.status && query.status !== 'All') {
    filter.kaizenStatus = query.status;
  }

  if (query.plant && query.plant !== 'All') {
    filter.plant = query.plant;
  }

  if (query.dateFrom || query.dateTo) {
    filter.requestedDate = {};
    if (query.dateFrom) {
      const from = parseDateUTC(query.dateFrom);
      if (from) filter.requestedDate.$gte = from;
    }
    if (query.dateTo) {
      const to = parseDateUTC(query.dateTo);
      if (to) {
        // Include the entire end day
        filter.requestedDate.$lte = new Date(to.getTime() + 86400000 - 1);
      }
    }
    if (Object.keys(filter.requestedDate).length === 0) {
      delete filter.requestedDate;
    }
  }

  if (query.overdueOnly === 'true') {
    const today = getTodayUTC();
    filter.priorityRequiredDate = { $ne: null, $lt: today };
    filter.kaizenStatus = { $nin: ['Completed', 'Cancelled'] };
  }

  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { controlNo: rx },
      { plant: rx },
      { requestingDeptLine: rx },
      { kaizenName: rx },
      { requestedBy: rx },
      { contactNumber: rx },
      { kaizenPriorityPurpose: rx },
      { carryoutBy: rx },
      { reasonForPending: rx },
      { countermeasure: rx },
      { takenByRequestorName: rx },
    ];
  }

  return filter;
}

function handleMongoError(err, res) {
  if (err && err.code === 11000) {
    const dupVal = err.keyValue ? Object.values(err.keyValue)[0] : '';
    return res.status(409).json({
      error: `Duplicate Control No "${dupVal}". Each Kaizen entry must have a unique Control No.`,
    });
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

// GET /api/kaizens/options - Suggestions & schema metadata
router.get('/options', async (req, res, next) => {
  try {
    const [plants, depts, carryoutBy, purposes] = await Promise.all([
      KaizenRequest.distinct('plant'),
      KaizenRequest.distinct('requestingDeptLine'),
      KaizenRequest.distinct('carryoutBy'),
      KaizenRequest.distinct('kaizenPriorityPurpose'),
    ]);

    res.json({
      columns: KAIZEN_COLUMNS,
      shifts: SHIFT_OPTIONS,
      statuses: STATUS_OPTIONS,
      plants: mergeUniqueCaseInsensitive(DEFAULT_PLANT_SUGGESTIONS, plants),
      depts: mergeUniqueCaseInsensitive(DEFAULT_DEPT_SUGGESTIONS, depts),
      carryoutBy: mergeUniqueCaseInsensitive(DEFAULT_CARRYOUT_BY_SUGGESTIONS, carryoutBy),
      priorityPurposes: mergeUniqueCaseInsensitive(DEFAULT_PRIORITY_PURPOSES, purposes),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/kaizens/next-control-no - Preview next DB-generated Control No
router.get('/next-control-no', async (req, res, next) => {
  try {
    const controlNo = await previewNextControlNo();
    res.json({ controlNo });
  } catch (err) {
    next(err);
  }
});

// GET /api/kaizens/stats - Dashboard KPIs and breakdowns
router.get('/stats', async (req, res, next) => {
  try {
    const today = getTodayUTC();
    const baseFilter = {};
    if (req.query.shift && req.query.shift !== 'All') {
      baseFilter.shift = req.query.shift;
    }

    const [
      total,
      yellowCount,
      whiteCount,
      statusAgg,
      overdueCount,
      plantAgg,
      monthAgg,
    ] = await Promise.all([
      KaizenRequest.countDocuments(baseFilter),
      KaizenRequest.countDocuments({ shift: 'Yellow' }),
      KaizenRequest.countDocuments({ shift: 'White' }),
      KaizenRequest.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$kaizenStatus', count: { $sum: 1 } } },
      ]),
      KaizenRequest.countDocuments({
        ...baseFilter,
        priorityRequiredDate: { $ne: null, $lt: today },
        kaizenStatus: { $nin: ['Completed', 'Cancelled'] },
      }),
      KaizenRequest.aggregate([
        { $match: baseFilter },
        { $group: { _id: '$plant', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
      KaizenRequest.aggregate([
        { $match: baseFilter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$requestedDate' } },
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ['$kaizenStatus', 'Completed'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
    ]);

    const statusCounts = {
      Pending: 0,
      'In Progress': 0,
      Completed: 0,
      'On Hold': 0,
      Cancelled: 0,
    };
    for (const row of statusAgg) {
      if (row._id && Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
        statusCounts[row._id] = row.count;
      }
    }

    res.json({
      total,
      shifts: {
        All: yellowCount + whiteCount,
        Yellow: yellowCount,
        White: whiteCount,
      },
      statuses: statusCounts,
      overdue: overdueCount,
      byPlant: plantAgg.map((p) => ({ plant: p._id || 'Unspecified', count: p.count })),
      byMonth: monthAgg.map((m) => ({
        month: m._id,
        total: m.total,
        completed: m.completed,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/kaizens/export - Export matching records to .xlsx monitoring workbook
router.get('/export', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const records = await KaizenRequest.find(filter)
      .sort({ requestedDate: 1, controlNo: 1 })
      .lean();

    const buffer = await buildMonitoringWorkbookBuffer(records, {
      shiftFilter: req.query.shift || 'All',
    });

    const todayStr = formatDateISO(getTodayUTC());
    const shiftSuffix =
      req.query.shift && req.query.shift !== 'All'
        ? `_${req.query.shift}_shift`
        : '';
    const filename = `Kaizen_Request_Monitoring_Sheet${shiftSuffix}_${todayStr}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
});

// POST /api/kaizens/import - Bulk import rows from an Excel monitoring workbook (Admin only)
router.post('/import', requireRole('admin'), (req, res, next) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message });
    }
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Please select an .xlsx file to upload' });
    }

    try {
      const mode = req.body.mode === 'upsert' ? 'upsert' : 'skip';
      const { parsedRecords, parseErrors } = await parseMonitoringWorkbook(req.file.buffer);

      if (parsedRecords.length === 0) {
        return res.status(400).json({
          error:
            parseErrors.length > 0
              ? 'No valid rows found in the uploaded workbook'
              : 'The uploaded Excel sheet has no data rows to import',
          parseErrors,
        });
      }

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const dbErrors = [];

      for (const record of parsedRecords) {
        try {
          if (mode === 'upsert') {
            const existing = await KaizenRequest.findOne({ controlNo: record.controlNo });
            if (existing) {
              Object.assign(existing, record);
              await existing.save();
              updated += 1;
            } else {
              await KaizenRequest.create(record);
              inserted += 1;
            }
          } else {
            const existing = await KaizenRequest.exists({ controlNo: record.controlNo });
            if (existing) {
              skipped += 1;
            } else {
              await KaizenRequest.create(record);
              inserted += 1;
            }
          }
        } catch (err) {
          dbErrors.push({
            controlNo: record.controlNo,
            message: err.message,
          });
        }
      }

      return res.json({
        totalParsed: parsedRecords.length,
        inserted,
        updated,
        skipped,
        parseErrors,
        dbErrors,
      });
    } catch (err) {
      return next(err);
    }
  });
});

// GET /api/kaizens - List records with filtering, sorting & pagination
router.get('/', async (req, res, next) => {
  try {
    const filter = buildFilterQuery(req.query);
    const sortBy = SORTABLE_FIELDS.has(req.query.sortBy) ? req.query.sortBy : 'requestedDate';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const page = Math.max(1, Number(req.query.page) || 1);
    const rawLimit = Number(req.query.limit);
    const limit = rawLimit === 0 ? 0 : Math.min(500, Math.max(1, rawLimit || 50));
    const skip = limit === 0 ? 0 : (page - 1) * limit;

    const sortObj = { [sortBy]: sortDir, createdAt: sortDir, controlNo: sortDir };

    const findQuery = KaizenRequest.find(filter).sort(sortObj);
    if (limit > 0) {
      findQuery.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([
      findQuery.lean(),
      KaizenRequest.countDocuments(filter),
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

// GET /api/kaizens/:id/drawing - Serve uploaded drawing image
router.get('/:id/drawing', async (req, res) => {
  try {
    const item = await KaizenRequest.findById(req.params.id).select('drawingFile').lean();
    if (!item || !item.drawingFile?.filename) {
      return res.status(404).json({ error: 'Drawing image not found' });
    }
    const safeName = path.basename(item.drawingFile.filename);
    const fullPath = path.join(DRAWINGS_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Drawing file missing on server' });
    }
    res.setHeader('Cache-Control', 'no-store');
    if (item.drawingFile.mimeType) {
      res.type(item.drawingFile.mimeType);
    }
    return res.sendFile(fullPath);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// POST /api/kaizens/:id/drawing - Upload or replace drawing image for a request
router.post('/:id/drawing', (req, res) => {
  uploadDrawing.single('drawing')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message });
    }
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Please select a drawing image to upload' });
    }
    try {
      const existing = await KaizenRequest.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: 'Kaizen record not found' });
      }
      const ext = ALLOWED_IMAGE_MIME[req.file.mimetype] || 'png';
      const filename = `${existing._id}_${crypto.randomUUID()}.${ext}`;
      fs.writeFileSync(path.join(DRAWINGS_DIR, filename), req.file.buffer);

      const previousFilename = existing.drawingFile?.filename;
      existing.drawingFile = {
        filename,
        originalName: String(req.file.originalname || '').slice(0, 160),
        mimeType: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date(),
      };
      await existing.save();

      if (previousFilename && previousFilename !== filename) {
        deleteDrawingFile(previousFilename);
      }
      return res.json(existing);
    } catch (err) {
      return handleMongoError(err, res);
    }
  });
});

// DELETE /api/kaizens/:id/drawing - Remove uploaded drawing image
router.delete('/:id/drawing', async (req, res) => {
  try {
    const existing = await KaizenRequest.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Kaizen record not found' });
    }
    const previousFilename = existing.drawingFile?.filename;
    existing.drawingFile = null;
    await existing.save();
    deleteDrawingFile(previousFilename);
    return res.json(existing);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// GET /api/kaizens/:id
router.get('/:id', async (req, res) => {
  try {
    const item = await KaizenRequest.findById(req.params.id).lean();
    if (!item) {
      return res.status(404).json({ error: 'Kaizen record not found' });
    }
    return res.json(item);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// POST /api/kaizens - Create a new Kaizen entry (Control No always auto-generated from DB)
router.post('/', async (req, res) => {
  try {
    const payload = sanitizeKaizenPayload(req.body, { partial: false });
    const cancelledErr = checkCancelledPermission(req.user, null, payload.kaizenStatus);
    if (cancelledErr) {
      return res.status(403).json({ error: cancelledErr });
    }
    payload.controlNo = await allocateNextControlNo();
    const created = await KaizenRequest.create(payload);
    return res.status(201).json(created);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// PUT /api/kaizens/:id - Full update (Control No remains immutable)
router.put('/:id', async (req, res) => {
  try {
    const payload = sanitizeKaizenPayload(req.body, { partial: false });
    const existing = await KaizenRequest.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Kaizen record not found' });
    }
    const cancelledErr = checkCancelledPermission(req.user, existing.kaizenStatus, payload.kaizenStatus);
    if (cancelledErr) {
      return res.status(403).json({ error: cancelledErr });
    }
    const updated = await KaizenRequest.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    return res.json(updated);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// PATCH /api/kaizens/:id - Partial / inline update (enforces GL vs Admin column ownership; Control No remains immutable)
router.patch('/:id', async (req, res) => {
  try {
    const payload = sanitizeKaizenPayload(req.body, { partial: true });
    const payloadKeys = Object.keys(payload);
    if (payloadKeys.length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update' });
    }
    const roleFieldErr = checkRoleFieldPermissions(req.user, payloadKeys);
    if (roleFieldErr) {
      return res.status(403).json({ error: roleFieldErr });
    }
    const existing = await KaizenRequest.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Kaizen record not found' });
    }
    const cancelledErr = checkCancelledPermission(req.user, existing.kaizenStatus, payload.kaizenStatus);
    if (cancelledErr) {
      return res.status(403).json({ error: cancelledErr });
    }
    const updated = await KaizenRequest.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    return res.json(updated);
  } catch (err) {
    return handleMongoError(err, res);
  }
});

// DELETE /api/kaizens/:id (Admin only)
router.delete('/:id', requireRole('admin'), async (req, res) => {
  try {
    const deleted = await KaizenRequest.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Kaizen record not found' });
    }
    deleteDrawingFile(deleted.drawingFile?.filename);
    await syncCounterAfterDelete(deleted.controlNo);
    return res.json({ deleted: true, id: req.params.id, controlNo: deleted.controlNo });
  } catch (err) {
    return handleMongoError(err, res);
  }
});

module.exports = router;
