const Driver = require('./models/Driver');

const seedDrivers = [
  { name: 'Ravi Kumar', vehicleNumber: 'KA01AB1234', inUse: false },
  { name: 'Suresh Babu', vehicleNumber: 'KA02CD5678', inUse: false },
  { name: 'Anita Sharma', vehicleNumber: 'MH03EF9012', inUse: false },
  { name: 'Deepak Nair', vehicleNumber: 'TN04GH3456', inUse: false },
  { name: 'Priya Patel', vehicleNumber: 'DL05IJ7890', inUse: false },
  { name: 'Mohammed Ali', vehicleNumber: 'AP06KL2345', inUse: false }
];

module.exports = async function seed() {
  const count = await Driver.countDocuments();
  if (count === 0) {
    await Driver.insertMany(seedDrivers);
    console.log(`[seed] Inserted ${seedDrivers.length} driver records.`);
  }
};
