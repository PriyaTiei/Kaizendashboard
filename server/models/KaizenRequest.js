const mongoose = require('mongoose');
const { SHIFT_OPTIONS, STATUS_OPTIONS } = require('../config/constants');

const kaizenRequestSchema = new mongoose.Schema(
  {
    controlNo: {
      type: String,
      required: [true, 'Control No is required'],
      trim: true,
      maxlength: [60, 'Control No cannot exceed 60 characters'],
    },
    requestedDate: {
      type: Date,
      required: [true, 'Requested Date is required'],
    },
    shift: {
      type: String,
      required: [true, 'Shift is required'],
      enum: {
        values: SHIFT_OPTIONS,
        message: 'Shift must be either Yellow or White',
      },
    },
    plant: {
      type: String,
      required: [true, 'Plant is required'],
      trim: true,
      maxlength: [100, 'Plant cannot exceed 100 characters'],
    },
    requestingDeptLine: {
      type: String,
      required: [true, 'Requesting dept/line is required'],
      trim: true,
      maxlength: [150, 'Requesting dept/line cannot exceed 150 characters'],
    },
    kaizenName: {
      type: String,
      required: [true, 'Kaizen name is required'],
      trim: true,
      maxlength: [300, 'Kaizen name cannot exceed 300 characters'],
    },
    qty: {
      type: Number,
      required: [true, 'Qty is required'],
      min: [1, 'Qty must be at least 1'],
      default: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Qty must be a whole number',
      },
    },
    requestedBy: {
      type: String,
      required: [true, 'Requested by is required'],
      trim: true,
      maxlength: [120, 'Requested by cannot exceed 120 characters'],
    },
    contactNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: [40, 'Contact number cannot exceed 40 characters'],
    },
    kaizenPriorityPurpose: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Kaizen priority (Mention purpose) cannot exceed 300 characters'],
    },
    priorityRequiredDate: {
      type: Date,
      default: null,
    },
    startDate: {
      type: Date,
      default: null,
    },
    completionDate: {
      type: Date,
      default: null,
    },
    carryoutBy: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Kaizen carryout by cannot exceed 120 characters'],
    },
    reasonForPending: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Reason for pending cannot exceed 500 characters'],
    },
    countermeasure: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Countermeasure cannot exceed 500 characters'],
    },
    kaizenStatus: {
      type: String,
      required: true,
      enum: {
        values: STATUS_OPTIONS,
        message: `Kaizen status must be one of: ${STATUS_OPTIONS.join(', ')}`,
      },
      default: 'Pending',
    },
    takenByRequestorName: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, "Kaizen taken by (Requestor's Name) cannot exceed 120 characters"],
    },
    // Extended fields from Kaizen Processing Request Sheet (TIEI_MNT_EDM-040-1)
    requestDeptSlNo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Request Dept Sl.No cannot exceed 60 characters'],
    },
    priorityCategory: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Category cannot exceed 80 characters'],
    },
    machine: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Machine cannot exceed 120 characters'],
    },
    material: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Material cannot exceed 200 characters'],
    },
    thickness: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Thickness cannot exceed 80 characters'],
    },
    purposeDetail: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Purpose detail cannot exceed 300 characters'],
    },
    gapPointSlNo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Gap point Sl.No cannot exceed 80 characters'],
    },
    reworkReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Reason for rework cannot exceed 300 characters'],
    },
    reworkTl: { type: String, trim: true, default: '', maxlength: [80] },
    reworkGl: { type: String, trim: true, default: '', maxlength: [80] },
    pillarTags: {
      type: [String],
      default: [],
    },
    dayLogs: {
      type: [
        new mongoose.Schema(
          {
            day: { type: Number, required: true },
            startDate: { type: String, trim: true, default: '' },
            completeDate: { type: String, trim: true, default: '' },
            startTime: { type: String, trim: true, default: '' },
            completeTime: { type: String, trim: true, default: '' },
            totalTime: { type: String, trim: true, default: '' },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    totalWorkTime: { type: String, trim: true, default: '', maxlength: [60] },
    doneBySign: { type: String, trim: true, default: '', maxlength: [80] },
    drawingCheckedTl: { type: String, trim: true, default: '', maxlength: [80] },
    drawingCheckedGl: { type: String, trim: true, default: '', maxlength: [80] },
    estimation: {
      type: new mongoose.Schema(
        {
          materialCost: { type: String, trim: true, default: '' },
          manHrsCost: { type: String, trim: true, default: '' },
          process: { type: String, trim: true, default: '' },
          machineCost: { type: String, trim: true, default: '' },
          finalCost: { type: String, trim: true, default: '' },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    qualityConfirmation: {
      type: new mongoose.Schema(
        {
          dimension: { type: String, trim: true, default: '' },
          painting: { type: String, trim: true, default: 'NOT DONE' },
          checkedByTl: { type: String, trim: true, default: '' },
          verifiedByGl: { type: String, trim: true, default: '' },
        },
        { _id: false }
      ),
      default: () => ({ painting: 'NOT DONE' }),
    },
    auditDate: {
      type: Date,
      default: null,
    },
    receiverDate: {
      type: Date,
      default: null,
    },
    receiverSign: { type: String, trim: true, default: '', maxlength: [80] },
    drawingFile: {
      type: new mongoose.Schema(
        {
          filename: { type: String, required: true },
          originalName: { type: String, default: '' },
          mimeType: { type: String, default: 'image/png' },
          size: { type: Number, default: 0 },
          uploadedAt: { type: Date, default: Date.now },
        },
        { _id: false }
      ),
      default: null,
    },
    isDummy: {
      type: Boolean,
      default: false,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: 'kaizen_requests',
  }
);

kaizenRequestSchema.index({ controlNo: 1 }, { unique: true });
kaizenRequestSchema.index({ shift: 1, requestedDate: -1 });
kaizenRequestSchema.index({ kaizenStatus: 1, shift: 1 });
kaizenRequestSchema.index({ plant: 1 });
kaizenRequestSchema.index({ priorityRequiredDate: 1 });

module.exports = mongoose.model('KaizenRequest', kaizenRequestSchema);
