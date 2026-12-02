const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { connectDB } = require('../config/db');
const KaizenRequest = require('../models/KaizenRequest');

const SAMPLE_DATA = [
  {
    controlNo: 'KZ-2026-001',
    requestedDate: new Date('2026-02-16T00:00:00.000Z'),
    shift: 'Yellow',
    plant: 'GD',
    requestingDeptLine: 'Head machining',
    kaizenName: 'Air Gun Hook & Hose Retractor Stand',
    qty: 4,
    requestedBy: 'Nagalinga',
    contactNumber: '9845011223',
    kaizenPriorityPurpose: 'Safety - Eliminate trip hazard near station 4',
    priorityRequiredDate: new Date('2026-02-22T00:00:00.000Z'),
    startDate: new Date('2026-02-17T00:00:00.000Z'),
    completionDate: new Date('2026-02-20T00:00:00.000Z'),
    carryoutBy: 'Manjunath',
    reasonForPending: '',
    countermeasure: '',
    kaizenStatus: 'Completed',
    takenByRequestorName: 'Nagalinga',
  },
  {
    controlNo: 'KZ-2026-002',
    requestedDate: new Date('2026-02-18T00:00:00.000Z'),
    shift: 'White',
    plant: 'TNGA',
    requestingDeptLine: 'Assly-1',
    kaizenName: 'Koro Koro Box Transfer Trolley Guide',
    qty: 2,
    requestedBy: 'Roopesh',
    contactNumber: '9845022334',
    kaizenPriorityPurpose: '4S Improvement - Smooth material flow',
    priorityRequiredDate: new Date('2026-02-28T00:00:00.000Z'),
    startDate: new Date('2026-02-19T00:00:00.000Z'),
    completionDate: null,
    carryoutBy: 'Harish',
    reasonForPending: 'Caster wheel stock awaited from stores',
    countermeasure: 'PR raised; temporary spare wheels fitted on bay 1',
    kaizenStatus: 'In Progress',
    takenByRequestorName: '',
  },
  {
    controlNo: 'KZ-2026-003',
    requestedDate: new Date('2026-02-20T00:00:00.000Z'),
    shift: 'Yellow',
    plant: 'GD',
    requestingDeptLine: 'Crank machining',
    kaizenName: 'Red & White Tag Shadow Board Stand',
    qty: 1,
    requestedBy: 'Sudeep',
    contactNumber: '9845033445',
    kaizenPriorityPurpose: 'Quality - Visual defect tag control',
    priorityRequiredDate: new Date('2026-03-05T00:00:00.000Z'),
    startDate: null,
    completionDate: null,
    carryoutBy: 'Albert',
    reasonForPending: 'MS sheet 1.6mm cutting scheduled',
    countermeasure: 'Assigned to fabrication bench for tomorrow morning shift',
    kaizenStatus: 'Pending',
    takenByRequestorName: '',
  },
  {
    controlNo: 'KZ-2026-004',
    requestedDate: new Date('2026-02-21T00:00:00.000Z'),
    shift: 'White',
    plant: 'PE',
    requestingDeptLine: 'Project',
    kaizenName: 'Nylon Pad Cutting Fixture Guard',
    qty: 2,
    requestedBy: 'Maneesh',
    contactNumber: '9845044556',
    kaizenPriorityPurpose: 'Safety - Finger pinch protection',
    priorityRequiredDate: new Date('2026-02-25T00:00:00.000Z'),
    startDate: new Date('2026-02-22T00:00:00.000Z'),
    completionDate: new Date('2026-02-24T00:00:00.000Z'),
    carryoutBy: 'Jayaram',
    reasonForPending: '',
    countermeasure: '',
    kaizenStatus: 'Completed',
    takenByRequestorName: 'Maneesh',
  },
];

async function runSeed() {
  const force = process.argv.includes('--force');
  await connectDB();

  const count = await KaizenRequest.countDocuments();
  if (count > 0 && !force) {
    console.log(`[Seed] Database already contains ${count} record(s). Use "npm run seed -- --force" to insert missing samples.`);
    process.exit(0);
  }

  let inserted = 0;
  for (const item of SAMPLE_DATA) {
    const exists = await KaizenRequest.exists({ controlNo: item.controlNo });
    if (!exists) {
      await KaizenRequest.create(item);
      inserted += 1;
    }
  }

  console.log(`[Seed] Inserted ${inserted} sample Kaizen request(s).`);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
