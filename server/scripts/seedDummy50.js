const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const { connectDB } = require('../config/db');
const KaizenRequest = require('../models/KaizenRequest');
const {
  allocateNextControlNo,
  syncCounterAfterDelete,
} = require('../services/controlNoService');

const PLANTS = ['GD', 'TNGA', 'PE', 'QC', 'DIE', 'ME', 'Utility', 'CQE'];
const DEPTS = [
  'Head machining',
  'Crank machining',
  'Block machining',
  'Assly-1',
  'Assly-2',
  'Assly-3',
  'MNT Block',
  'Crank MNT',
  'DCP',
  'Project',
];
const KAIZEN_JOBS = [
  'Air Gun Hook & Hose Retractor Stand',
  'Koro Koro Box Transfer Trolley Guide',
  'Red & White Tag Shadow Board Stand',
  'Tool Holder Shadow Foam Tray',
  'Chip Conveyor Splash Guard Bracket',
  'Torque Wrench Ergonomic Holder',
  'Oil Mist Tray Drain Valve Assembly',
  'Conveyor Stopper Pin Poka-Yoke',
  'Spanner & Allen Key Visual Rack',
  'Nylon Pad Cutting Fixture Guard',
  'Coolant Nozzle Flexible Clamp Mount',
  'Inspection Gauge Calibration Stand',
  'Cap Bolt Transferring Bin Divider',
  'Safety Interlock Door Handle Stopper',
  'Rejected Part Lockable Scrap Chute',
  'Parts Washing Basket Drain Stand',
  'Barcode Scanner Cradle Mount',
  'Pallet Alignment Guide Rail',
  'Emergency Stop Guard Shroud',
  'Floor Marking Stencil Storage Frame',
  'Air Pressure Regulator Protective Cage',
  'Tool Bit Sorting Bin Stand',
  'Machined Crank Deburring Support Jig',
  'Cleaning Brush & Mop 4S Shadow Stand',
  'Workstation LED Task Light Bracket',
];
const REQUESTORS = [
  'Nagalinga',
  'Roopesh',
  'Sudeep',
  'Maneesh',
  'Ashok',
  'Chandru',
  'Stephan',
  'Prajwal',
  'Srivishnu',
  'Benny Raj',
];
const CARRYOUT_TEAM = [
  'Manjunath',
  'Harish',
  'Albert',
  'Jayaram',
  'Gundappa',
  'Raghu',
];
const PURPOSES = [
  'Safety - Eliminate pinch/trip hazard',
  'Quality - Prevent part mix-up / scratch',
  '4S Improvement - Visual tool organization',
  'Production - Reduce cycle/handling time',
  'Moral Improvement - Ergonomic operator reach',
  'Cost Reduction - In-house fabrication',
];
const PENDING_REASONS = [
  'MS plate 1.6mm material awaited from stores',
  'Awaiting machine weekend shutdown window',
  'Caster wheels procurement PR under approval',
  'Fabrication bay occupied with urgent safety job',
  'Drawing confirmation pending from line TL',
];
const COUNTERMEASURES = [
  'Material indented; scheduled for tomorrow shift',
  'Temporary stand deployed; permanent mount queued',
  'Fabrication assigned to weld bench 2',
  'Joint line inspection scheduled with requesting TL',
  'Parts kitted and ready for installation',
];

function addDaysUTC(baseDate, deltaDays) {
  return new Date(baseDate.getTime() + deltaDays * 86400000);
}

function getTodayUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function buildDummyItems(count = 50) {
  const today = getTodayUTC();
  const statusPool = [
    'Completed',
    'Completed',
    'In Progress',
    'Pending',
    'Pending',
    'On Hold',
    'Cancelled',
  ];

  const items = [];
  for (let i = 0; i < count; i += 1) {
    const shift = i % 2 === 0 ? 'Yellow' : 'White';
    const plant = PLANTS[i % PLANTS.length];
    const dept = DEPTS[i % DEPTS.length];
    const kaizenName = `${KAIZEN_JOBS[i % KAIZEN_JOBS.length]} #${Math.floor(i / KAIZEN_JOBS.length) + 1}`;
    const requestor = REQUESTORS[i % REQUESTORS.length];
    const carryoutBy = CARRYOUT_TEAM[i % CARRYOUT_TEAM.length];
    const status = statusPool[i % statusPool.length];

    // Spread requested dates across the last 55 days (newest items first in sequence)
    const daysAgo = Math.max(0, 54 - i);
    const requestedDate = addDaysUTC(today, -daysAgo);

    // Make ~8 non-completed items overdue (priorityRequiredDate < today) and others upcoming
    const makeOverdue = status !== 'Completed' && status !== 'Cancelled' && i % 4 === 1;
    const priorityRequiredDate = makeOverdue
      ? addDaysUTC(today, -((i % 7) + 2))
      : addDaysUTC(requestedDate, 7 + (i % 10));

    const startDate =
      status === 'Pending' ? null : addDaysUTC(requestedDate, 1 + (i % 3));
    const completionDate =
      status === 'Completed' ? addDaysUTC(startDate || requestedDate, 2 + (i % 4)) : null;

    const needsReason = status === 'Pending' || status === 'On Hold' || status === 'In Progress';
    const reasonForPending = needsReason ? PENDING_REASONS[i % PENDING_REASONS.length] : '';
    const countermeasure = needsReason ? COUNTERMEASURES[i % COUNTERMEASURES.length] : '';

    items.push({
      requestedDate,
      shift,
      plant,
      requestingDeptLine: dept,
      kaizenName,
      qty: (i % 5) + 1,
      requestedBy: requestor,
      contactNumber: `98450${String(10000 + i * 137).slice(-5)}`,
      kaizenPriorityPurpose: PURPOSES[i % PURPOSES.length],
      priorityRequiredDate,
      startDate,
      completionDate,
      carryoutBy: status === 'Pending' && i % 3 === 0 ? '' : carryoutBy,
      reasonForPending,
      countermeasure,
      kaizenStatus: status,
      takenByRequestorName: status === 'Completed' ? requestor : '',
      isDummy: true,
    });
  }
  return items;
}

async function removeDummyItems() {
  const dummyDocs = await KaizenRequest.find({ isDummy: true })
    .select('controlNo')
    .lean();

  if (dummyDocs.length === 0) {
    console.log('[Dummy Seed] No dummy items found to remove.');
    return;
  }

  const res = await KaizenRequest.deleteMany({ isDummy: true });
  for (const doc of dummyDocs) {
    await syncCounterAfterDelete(doc.controlNo);
  }
  console.log(`[Dummy Seed] Removed ${res.deletedCount} dummy item(s).`);
}

async function run() {
  await connectDB();

  if (process.argv.includes('--remove') || process.argv.includes('--clear')) {
    await removeDummyItems();
    process.exit(0);
  }

  const existingDummyCount = await KaizenRequest.countDocuments({ isDummy: true });
  if (existingDummyCount > 0 && !process.argv.includes('--force')) {
    console.log(
      `[Dummy Seed] Already found ${existingDummyCount} dummy item(s). Run with --remove to delete them or --force to add 50 more.`
    );
    process.exit(0);
  }

  const items = buildDummyItems(50);
  const createdControlNos = [];
  for (const item of items) {
    const controlNo = await allocateNextControlNo();
    await KaizenRequest.create({ ...item, controlNo });
    createdControlNos.push(controlNo);
  }

  console.log(
    `[Dummy Seed] Inserted ${createdControlNos.length} dummy item(s): ${createdControlNos[0]} .. ${
      createdControlNos[createdControlNos.length - 1]
    }`
  );
  process.exit(0);
}

run().catch((err) => {
  console.error('[Dummy Seed] Error:', err);
  process.exit(1);
});
