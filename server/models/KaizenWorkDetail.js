const mongoose = require('mongoose');
const { SHIFT_OPTIONS, STATUS_OPTIONS } = require('../config/constants');

const calcInputsSchema = new mongoose.Schema(
  {
    lengthMm: { type: Number, default: 0, min: 0 },
    breadthMm: { type: Number, default: 0, min: 0 },
    thicknessMm: { type: Number, default: 0, min: 0 },
    densityKgPerCum: { type: Number, default: 7850, min: 0 },
    materialRatePerKg: { type: Number, default: 100, min: 0 },
    workingHours: { type: Number, default: 0, min: 0 },
    operatorRatePerHr: { type: Number, default: 350, min: 0 },
  },
  { _id: false }
);

const kaizenWorkDetailSchema = new mongoose.Schema(
  {
    slNo: {
      type: Number,
      required: [true, 'Sl No. is required'],
      min: [1, 'Sl No. must be at least 1'],
    },
    shift: {
      type: String,
      required: [true, 'SHIFT is required'],
      enum: {
        values: SHIFT_OPTIONS,
        message: 'SHIFT must be either Yellow or White',
      },
    },
    plant: {
      type: String,
      required: [true, 'Plant is required'],
      trim: true,
      maxlength: [100, 'Plant cannot exceed 100 characters'],
    },
    lineDept: {
      type: String,
      required: [true, 'Line/dept is required'],
      trim: true,
      maxlength: [150, 'Line/dept cannot exceed 150 characters'],
    },
    requestedBy: {
      type: String,
      required: [true, 'Kaizen requested by (Name) is required'],
      trim: true,
      maxlength: [120, 'Kaizen requested by cannot exceed 120 characters'],
    },
    jobName: {
      type: String,
      required: [true, 'Job Name is required'],
      trim: true,
      maxlength: [300, 'Job Name cannot exceed 300 characters'],
    },
    qtyRequested: {
      type: Number,
      required: [true, 'Quantity requested is required'],
      min: [1, 'Quantity requested must be at least 1'],
      default: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Quantity requested must be a whole number',
      },
    },
    requestDate: {
      type: Date,
      required: [true, 'Request date is required'],
    },
    startDate: {
      type: Date,
      default: null,
    },
    month: {
      type: Number,
      default: null,
    },
    weekNo: {
      type: Number,
      default: null,
    },
    year: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: STATUS_OPTIONS,
        message: `Status must be one of: ${STATUS_OPTIONS.join(', ')}`,
      },
      default: 'Pending',
    },
    handoverDate: {
      type: Date,
      default: null,
    },
    doneBy: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Kaizen requested done by cannot exceed 120 characters'],
    },
    timeTakenDays: {
      type: Number,
      default: null,
      min: 0,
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
      maxlength: [500, 'Counter measure cannot exceed 500 characters'],
    },
    // Tab 2 (VENDOR.) and Tab 3 (INHOUSE) formula inputs
    vendorCalc: {
      type: calcInputsSchema,
      default: () => ({ operatorRatePerHr: 350 }),
    },
    ihCalc: {
      type: calcInputsSchema,
      default: () => ({ operatorRatePerHr: 300 }),
    },
    // Vendor cost breakdown & total
    vendorMaterialCost: { type: Number, default: 0, min: 0 },
    vendorLabourCost: { type: Number, default: 0, min: 0 },
    vendorPowerCost: { type: Number, default: 0, min: 0 },
    vendorTransportationCost: { type: Number, default: 0, min: 0 },
    totalVendorCost: { type: Number, default: 0, min: 0 },
    // In-House cost breakdown & total
    ihMaterialCost: { type: Number, default: 0, min: 0 },
    ihLabourCost: { type: Number, default: 0, min: 0 },
    ihConsumablesCost: { type: Number, default: 0, min: 0 },
    ihPowerCost: { type: Number, default: 0, min: 0 },
    totalIhCost: { type: Number, default: 0, min: 0 },
    // Cost Reduction (Total Vendor Cost - Total IH Cost)
    cr: { type: Number, default: 0 },
    importSource: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    collection: 'kaizen_work_details',
  }
);

kaizenWorkDetailSchema.index({ slNo: 1 }, { unique: true });
kaizenWorkDetailSchema.index({ requestDate: -1, slNo: -1 });
kaizenWorkDetailSchema.index({ shift: 1, requestDate: -1 });
kaizenWorkDetailSchema.index({ status: 1, shift: 1 });
kaizenWorkDetailSchema.index({ plant: 1 });
kaizenWorkDetailSchema.index({ year: 1, month: 1 });

module.exports = mongoose.model('KaizenWorkDetail', kaizenWorkDetailSchema);
