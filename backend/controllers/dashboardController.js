const TestRun = require('../models/TestRun');
const { isRunning, startRun, subscribeToLogs } = require('../services/dashboardService');

const VALID_BROWSERS = ['chromium', 'firefox', 'webkit'];

async function runTests(req, res, next) {
  try {
    const { browser } = req.body;
    if (!VALID_BROWSERS.includes(browser)) {
      return res.status(400).json({ error: 'browser must be chromium, firefox, or webkit' });
    }
    if (isRunning()) {
      return res.status(409).json({ error: 'A test run is already in progress' });
    }
    const runId = await startRun(browser);
    return res.status(200).json({ runId });
  } catch (err) {
    next(err);
  }
}

async function streamLogs(req, res, next) {
  try {
    const { runId } = req.params;
    const testRun = await TestRun.findOne({ runId });
    if (!testRun) {
      return res.status(404).json({ error: 'Test run not found' });
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    for (const line of testRun.logs) {
      res.write(`event: log\ndata: ${JSON.stringify(line)}\n\n`);
    }
    if (testRun.status === 'completed' || testRun.status === 'failed') {
      res.write(`event: done\ndata: \n\n`);
      return res.end();
    }
    subscribeToLogs(runId, res);
  } catch (err) {
    next(err);
  }
}

async function getResult(req, res, next) {
  try {
    const { runId } = req.params;
    const testRun = await TestRun.findOne({ runId });
    if (!testRun) {
      return res.status(404).json({ error: 'Test run not found' });
    }
    return res.status(200).json(testRun);
  } catch (err) {
    next(err);
  }
}

async function getAllResults(req, res, next) {
  try {
    const results = await TestRun.find().sort({ startTime: -1 });
    return res.status(200).json(results);
  } catch (err) {
    next(err);
  }
}

module.exports = { runTests, streamLogs, getResult, getAllResults };
