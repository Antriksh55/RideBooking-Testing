require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

const app = express();

// CORS
app.use(cors());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../frontend')));

// Serve dashboard static files at /dashboard
app.use('/dashboard', express.static(path.join(__dirname, '../dashboard')));

// Serve Playwright HTML reports at /reports
app.use('/reports', express.static(path.join(__dirname, '../reports')));

// JSON body parser
app.use(express.json());

// Malformed JSON error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  next(err);
});

// Routes (mounted after models are ready)
const authRoutes = require('./routes/auth');
const ridesRoutes = require('./routes/rides');
const dashboardRoutes = require('./routes/dashboard');

app.use('/api/auth', authRoutes);
app.use('/api/rides', ridesRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Test-only reset endpoint — resets driver state and cancels active rides
if (process.env.NODE_ENV === 'test') {
  const Driver = require('./models/Driver');
  const Ride = require('./models/Ride');
  app.post('/api/test/reset', async (req, res) => {
    try {
      await Driver.updateMany({}, { $set: { inUse: false } });
      await Ride.updateMany({ status: 'confirmed' }, { $set: { status: 'cancelled' } });
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Connect to MongoDB and start server
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    const seed = require('./seed');
    await seed();
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });

module.exports = app;
