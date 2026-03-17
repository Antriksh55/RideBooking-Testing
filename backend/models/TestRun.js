const mongoose = require('mongoose');

const testRunSchema = new mongoose.Schema({
  runId: { type: String, required: true, unique: true },
  browser: { type: String, required: true, enum: ['chromium', 'firefox', 'webkit'] },
  status: { type: String, required: true, enum: ['running', 'completed', 'failed'], default: 'running' },
  logs: { type: [String], default: [] },
  total: { type: Number, default: 0 },
  passed: { type: Number, default: 0 },
  failed: { type: Number, default: 0 },
  startTime: { type: Date, default: Date.now },
  endTime: { type: Date }
});

module.exports = mongoose.model('TestRun', testRunSchema);
