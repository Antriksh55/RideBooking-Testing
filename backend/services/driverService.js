const Driver = require('../models/Driver');

async function assignDriver() {
  const driver = await Driver.findOneAndUpdate(
    { inUse: false },
    { $set: { inUse: true } },
    { new: true }
  );
  if (!driver) {
    throw new Error('No drivers available');
  }
  return driver;
}

async function releaseDriver(driverId) {
  await Driver.findByIdAndUpdate(driverId, { $set: { inUse: false } });
}

module.exports = { assignDriver, releaseDriver };
