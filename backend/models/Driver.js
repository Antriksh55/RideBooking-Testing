const mongoose = require('mongoose');

const driverSchema = new mongoose.Schema({
  name: { type: String, required: true },
  vehicleNumber: { type: String, required: true },
  inUse: { type: Boolean, default: false }
});

module.exports = mongoose.model('Driver', driverSchema);
