const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { bookRide, getCurrentRide, cancelRide, getRideHistory } = require('../controllers/ridesController');

// Apply JWT middleware to all routes
router.use(authMiddleware);

// Route order matters: /current and /history must come before /:bookingId/cancel
router.get('/current', getCurrentRide);
router.get('/history', getRideHistory);
router.post('/book', bookRide);
router.patch('/:bookingId/cancel', cancelRide);

module.exports = router;
