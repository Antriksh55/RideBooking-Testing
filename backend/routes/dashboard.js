const express = require('express');
const router = express.Router();
const { runTests, streamLogs, getResult, getAllResults } = require('../controllers/dashboardController');

// POST /api/dashboard/run-tests
router.post('/run-tests', runTests);

// GET /api/dashboard/logs/:runId (SSE)
router.get('/logs/:runId', streamLogs);

// GET /api/dashboard/results — must come before /results/:runId to avoid route conflict
router.get('/results', getAllResults);

// GET /api/dashboard/results/:runId
router.get('/results/:runId', getResult);

module.exports = router;
