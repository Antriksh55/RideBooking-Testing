const { spawn } = require('child_process');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const TestRun = require('../models/TestRun');

// In-memory state
let activeRunId = null;
const sseClients = new Map(); // runId -> Set of res objects

function isRunning() {
  return activeRunId !== null;
}

async function startRun(browser) {
  const runId = uuidv4();
  activeRunId = runId;

  // Create DB record
  const testRun = new TestRun({ runId, browser, status: 'running', startTime: new Date() });
  await testRun.save();

  // Resolve path to tests directory
  const testsDir = path.resolve(__dirname, '../../tests');

  // Spawn playwright
  const child = spawn('npx', ['playwright', 'test', '--project=' + browser, '--reporter=line'], {
    cwd: testsDir,
    shell: true,
    env: { ...process.env, FORCE_COLOR: '0' }
  });

  function broadcast(runId, line) {
    const clients = sseClients.get(runId);
    if (clients) {
      for (const res of clients) {
        res.write(`event: log\ndata: ${JSON.stringify(line)}\n\n`);
      }
    }
    // Buffer in DB
    TestRun.findOneAndUpdate({ runId }, { $push: { logs: line } }).catch(() => {});
  }

  child.stdout.on('data', (data) => {
    const lines = data.toString().split('\n').filter(l => l.trim());
    lines.forEach(line => broadcast(runId, line));
  });

  child.stderr.on('data', (data) => {
    const lines = data.toString().split('\n').filter(l => l.trim());
    lines.forEach(line => broadcast(runId, line));
  });

  child.on('close', async (code) => {
    // Parse results from buffered logs
    const run = await TestRun.findOne({ runId });
    let total = 0, passed = 0, failed = 0;
    if (run && run.logs) {
      for (const line of run.logs) {
        // Playwright line reporter: "X passed", "X failed", "X flaky"
        const passMatch = line.match(/(\d+)\s+passed/);
        const failMatch = line.match(/(\d+)\s+failed/);
        if (passMatch) passed = parseInt(passMatch[1]);
        if (failMatch) failed = parseInt(failMatch[1]);
      }
      total = passed + failed;
    }

    const status = code === 0 ? 'completed' : (total > 0 ? 'completed' : 'failed');
    await TestRun.findOneAndUpdate({ runId }, {
      status,
      total,
      passed,
      failed,
      endTime: new Date()
    });

    // Notify SSE clients run is done
    const clients = sseClients.get(runId);
    if (clients) {
      for (const res of clients) {
        res.write(`event: done\ndata: \n\n`);
        res.end();
      }
      sseClients.delete(runId);
    }

    activeRunId = null;
  });

  return runId;
}

function subscribeToLogs(runId, res) {
  if (!sseClients.has(runId)) {
    sseClients.set(runId, new Set());
  }
  sseClients.get(runId).add(res);

  // Remove client on disconnect
  res.on('close', () => {
    const clients = sseClients.get(runId);
    if (clients) clients.delete(res);
  });
}

module.exports = { isRunning, startRun, subscribeToLogs };
