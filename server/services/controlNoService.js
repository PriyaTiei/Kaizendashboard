const Counter = require('../models/Counter');
const KaizenRequest = require('../models/KaizenRequest');

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getControlNoConfig() {
  const prefix = (process.env.CONTROL_NO_PREFIX || 'KZ').trim() || 'KZ';
  const year = new Date().getUTCFullYear();
  const counterId = `kaizen_${prefix}_${year}`;
  const pattern = new RegExp(`^${escapeRegex(prefix)}-${year}-(\\d+)$`, 'i');
  return { prefix, year, counterId, pattern };
}

function formatControlNo(prefix, year, seq) {
  return `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
}

async function getMaxExistingSeq(pattern) {
  const docs = await KaizenRequest.find({ controlNo: pattern })
    .select('controlNo')
    .lean();

  let maxSeq = 0;
  for (const doc of docs) {
    const m = pattern.exec(doc.controlNo);
    if (m) {
      const n = Number(m[1]);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return { maxSeq, count: docs.length };
}

async function previewNextControlNo() {
  const { prefix, year, counterId, pattern } = getControlNoConfig();
  const [counter, existing] = await Promise.all([
    Counter.findById(counterId).lean(),
    getMaxExistingSeq(pattern),
  ]);

  const currentSeq = existing.count === 0 && !counter ? 0 : Math.max(counter?.seq || 0, existing.maxSeq);
  return formatControlNo(prefix, year, currentSeq + 1);
}

async function allocateNextControlNo() {
  const { prefix, year, counterId, pattern } = getControlNoConfig();
  const { maxSeq } = await getMaxExistingSeq(pattern);

  // Sync counter to at least the highest existing Control No in kaizen_requests
  await Counter.updateOne(
    { _id: counterId },
    { $max: { seq: maxSeq } },
    { upsert: true }
  );

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const updated = await Counter.findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    ).lean();

    const candidate = formatControlNo(prefix, year, updated.seq);
    const exists = await KaizenRequest.exists({ controlNo: candidate });
    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Unable to allocate a unique Control No');
}

async function syncCounterAfterDelete(deletedControlNo) {
  if (!deletedControlNo) return;
  const { prefix, year, counterId, pattern } = getControlNoConfig();

  // Check if deleted item belonged to current prefix/year (or parse its year)
  const genericMatch = /^([A-Za-z0-9_-]+)-(\d{4})-(\d+)$/.exec(String(deletedControlNo).trim());
  if (!genericMatch) return;

  const delPrefix = genericMatch[1];
  const delYear = genericMatch[2];
  const delCounterId = delPrefix.toUpperCase() === prefix.toUpperCase() && Number(delYear) === year
    ? counterId
    : `kaizen_${delPrefix}_${delYear}`;
  const delPattern = new RegExp(`^${escapeRegex(delPrefix)}-${delYear}-(\\d+)$`, 'i');

  const remaining = await KaizenRequest.countDocuments({ controlNo: delPattern });
  if (remaining === 0) {
    await Counter.updateOne({ _id: delCounterId }, { $set: { seq: 0 } });
  }
}

module.exports = {
  previewNextControlNo,
  allocateNextControlNo,
  syncCounterAfterDelete,
};
