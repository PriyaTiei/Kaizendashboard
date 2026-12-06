function round2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function toNonNegNumber(value, fallback = 0) {
  if (value === '' || value === null || value === undefined) return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

/**
 * Excel-compatible WEEKNUM (Sunday-start, 1..53) in UTC.
 */
function getWeekNumberUTC(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const jan1Day = jan1.getUTCDay(); // 0 (Sun) .. 6 (Sat)
  const dayOfYear = Math.floor((date - jan1) / 86400000) + 1;
  return Math.ceil((dayOfYear + jan1Day) / 7);
}

/**
 * Computes Month, Week No., Year from requestDate and inclusive Time Taken (days).
 */
function computeScheduleDerivedFields(requestDate, startDate, handoverDate) {
  const month = requestDate instanceof Date && !Number.isNaN(requestDate.getTime())
    ? requestDate.getUTCMonth() + 1
    : null;
  const weekNo = getWeekNumberUTC(requestDate);
  const year = requestDate instanceof Date && !Number.isNaN(requestDate.getTime())
    ? requestDate.getUTCFullYear()
    : null;

  let timeTakenDays = null;
  const baseDate = startDate || requestDate;
  if (
    handoverDate instanceof Date &&
    !Number.isNaN(handoverDate.getTime()) &&
    baseDate instanceof Date &&
    !Number.isNaN(baseDate.getTime())
  ) {
    const diff = Math.round((handoverDate - baseDate) / 86400000) + 1;
    timeTakenDays = Math.max(1, diff);
  }

  return { month, weekNo, year, timeTakenDays };
}

/**
 * Tab 2 (VENDOR.) and Tab 3 (INHOUSE) sheet formula engine:
 * - Volume (mm³) = Length * Breadth * Thickness
 * - Volume (m³)  = Volume(mm³) / 10^9
 * - Weight (kg)  = Density (7850) * Volume(m³)
 * - Material (₹) = Weight * Material Rate (₹100/kg)
 * - Operator (₹) = Working Hours * Operator Rate (₹350/hr Vendor, ₹300/hr In-House)
 */
function computeSheetCalcBreakdown(rawCalc = {}, defaultOperatorRate = 350) {
  const lengthMm = toNonNegNumber(rawCalc.lengthMm, 0);
  const breadthMm = toNonNegNumber(rawCalc.breadthMm, 0);
  const thicknessMm = toNonNegNumber(rawCalc.thicknessMm, 0);
  const densityKgPerCum = toNonNegNumber(rawCalc.densityKgPerCum, 7850) || 7850;
  const materialRatePerKg = toNonNegNumber(rawCalc.materialRatePerKg, 100);
  const workingHours = toNonNegNumber(rawCalc.workingHours, 0);
  const operatorRatePerHr = toNonNegNumber(rawCalc.operatorRatePerHr, defaultOperatorRate);

  const volumeCumm = lengthMm * breadthMm * thicknessMm;
  const volumeCum = volumeCumm / 1e9;
  const weightKg = volumeCum * densityKgPerCum;
  const materialCost = round2(weightKg * materialRatePerKg);
  const labourCost = round2(workingHours * operatorRatePerHr);

  return {
    inputs: {
      lengthMm,
      breadthMm,
      thicknessMm,
      densityKgPerCum,
      materialRatePerKg,
      workingHours,
      operatorRatePerHr,
    },
    volumeCumm: round2(volumeCumm),
    volumeCum,
    weightKg: Math.round(weightKg * 10000) / 10000,
    materialCost,
    labourCost,
  };
}

/**
 * Computes Total Vendor Cost, Total IH Cost, and Cost Reduction (CR).
 */
function computeCostTotals(costs = {}) {
  const vendorMaterialCost = toNonNegNumber(costs.vendorMaterialCost, 0);
  const vendorLabourCost = toNonNegNumber(costs.vendorLabourCost, 0);
  const vendorPowerCost = toNonNegNumber(costs.vendorPowerCost, 0);
  const vendorTransportationCost = toNonNegNumber(costs.vendorTransportationCost, 0);

  const ihMaterialCost = toNonNegNumber(costs.ihMaterialCost, 0);
  const ihLabourCost = toNonNegNumber(costs.ihLabourCost, 0);
  const ihConsumablesCost = toNonNegNumber(costs.ihConsumablesCost, 0);
  const ihPowerCost = toNonNegNumber(costs.ihPowerCost, 0);

  const totalVendorCost = round2(
    vendorMaterialCost + vendorLabourCost + vendorPowerCost + vendorTransportationCost
  );
  const totalIhCost = round2(
    ihMaterialCost + ihLabourCost + ihConsumablesCost + ihPowerCost
  );
  const cr = round2(totalVendorCost - totalIhCost);

  return {
    vendorMaterialCost: round2(vendorMaterialCost),
    vendorLabourCost: round2(vendorLabourCost),
    vendorPowerCost: round2(vendorPowerCost),
    vendorTransportationCost: round2(vendorTransportationCost),
    totalVendorCost,
    ihMaterialCost: round2(ihMaterialCost),
    ihLabourCost: round2(ihLabourCost),
    ihConsumablesCost: round2(ihConsumablesCost),
    ihPowerCost: round2(ihPowerCost),
    totalIhCost,
    cr,
  };
}

module.exports = {
  round2,
  toNonNegNumber,
  getWeekNumberUTC,
  computeScheduleDerivedFields,
  computeSheetCalcBreakdown,
  computeCostTotals,
};
