import { toDateInputValue } from './formatters';

export const DEFAULT_VENDOR_RATE_PER_HR = 350;
export const DEFAULT_IH_RATE_PER_HR = 300;
export const DEFAULT_DENSITY_KG_CUM = 7850;
export const DEFAULT_MATERIAL_RATE_PER_KG = 100;

export function formatINR(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function createEmptyCalcInputs(operatorRatePerHr) {
  return {
    lengthMm: '',
    breadthMm: '',
    thicknessMm: '',
    densityKgPerCum: DEFAULT_DENSITY_KG_CUM,
    materialRatePerKg: DEFAULT_MATERIAL_RATE_PER_KG,
    workingHours: '',
    operatorRatePerHr,
  };
}

export function createEmptyWorkDetailDraft(defaultShift = 'Yellow', slNo = '') {
  const today = new Date().toISOString().slice(0, 10);
  return {
    slNo,
    shift: defaultShift === 'White' ? 'White' : 'Yellow',
    plant: '',
    lineDept: '',
    requestedBy: '',
    jobName: '',
    qtyRequested: 1,
    requestDate: today,
    startDate: '',
    status: 'Pending',
    handoverDate: '',
    doneBy: '',
    reasonForPending: '',
    countermeasure: '',
    vendorCalc: createEmptyCalcInputs(DEFAULT_VENDOR_RATE_PER_HR),
    ihCalc: createEmptyCalcInputs(DEFAULT_IH_RATE_PER_HR),
    vendorMaterialCost: 0,
    vendorLabourCost: 0,
    vendorPowerCost: 0,
    vendorTransportationCost: 0,
    ihMaterialCost: 0,
    ihLabourCost: 0,
    ihConsumablesCost: 0,
    ihPowerCost: 0,
  };
}

export function workDetailRecordToDraft(rec) {
  if (!rec) return createEmptyWorkDetailDraft();
  return {
    slNo: rec.slNo ?? '',
    shift: rec.shift || 'Yellow',
    plant: rec.plant || '',
    lineDept: rec.lineDept || '',
    requestedBy: rec.requestedBy || '',
    jobName: rec.jobName || '',
    qtyRequested: rec.qtyRequested ?? 1,
    requestDate: toDateInputValue(rec.requestDate),
    startDate: toDateInputValue(rec.startDate),
    status: rec.status || 'Pending',
    handoverDate: toDateInputValue(rec.handoverDate),
    doneBy: rec.doneBy || '',
    reasonForPending: rec.reasonForPending || '',
    countermeasure: rec.countermeasure || '',
    vendorCalc: {
      lengthMm: rec.vendorCalc?.lengthMm || '',
      breadthMm: rec.vendorCalc?.breadthMm || '',
      thicknessMm: rec.vendorCalc?.thicknessMm || '',
      densityKgPerCum: rec.vendorCalc?.densityKgPerCum ?? DEFAULT_DENSITY_KG_CUM,
      materialRatePerKg: rec.vendorCalc?.materialRatePerKg ?? DEFAULT_MATERIAL_RATE_PER_KG,
      workingHours: rec.vendorCalc?.workingHours || '',
      operatorRatePerHr: rec.vendorCalc?.operatorRatePerHr ?? DEFAULT_VENDOR_RATE_PER_HR,
    },
    ihCalc: {
      lengthMm: rec.ihCalc?.lengthMm || '',
      breadthMm: rec.ihCalc?.breadthMm || '',
      thicknessMm: rec.ihCalc?.thicknessMm || '',
      densityKgPerCum: rec.ihCalc?.densityKgPerCum ?? DEFAULT_DENSITY_KG_CUM,
      materialRatePerKg: rec.ihCalc?.materialRatePerKg ?? DEFAULT_MATERIAL_RATE_PER_KG,
      workingHours: rec.ihCalc?.workingHours || '',
      operatorRatePerHr: rec.ihCalc?.operatorRatePerHr ?? DEFAULT_IH_RATE_PER_HR,
    },
    vendorMaterialCost: rec.vendorMaterialCost ?? 0,
    vendorLabourCost: rec.vendorLabourCost ?? 0,
    vendorPowerCost: rec.vendorPowerCost ?? 0,
    vendorTransportationCost: rec.vendorTransportationCost ?? 0,
    ihMaterialCost: rec.ihMaterialCost ?? 0,
    ihLabourCost: rec.ihLabourCost ?? 0,
    ihConsumablesCost: rec.ihConsumablesCost ?? 0,
    ihPowerCost: rec.ihPowerCost ?? 0,
  };
}
