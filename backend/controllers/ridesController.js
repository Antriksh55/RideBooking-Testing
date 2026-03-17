const Ride = require('../models/Ride');
const Driver = require('../models/Driver');
const { assignDriver, releaseDriver } = require('../services/driverService');

const VALID_RIDE_TYPES = ['auto', 'cab', 'bike'];

async function bookRide(req, res, next) {
  try {
    const { pickupLocation, dropLocation, rideType } = req.body;

    if (!pickupLocation || !dropLocation || !rideType) {
      return res.status(400).json({ error: 'pickupLocation, dropLocation, and rideType are required' });
    }

    if (!VALID_RIDE_TYPES.includes(rideType)) {
      return res.status(400).json({ error: 'rideType must be auto, cab, or bike' });
    }

    await new Promise(r => setTimeout(r, parseInt(process.env.MOCK_DELAY_MS ?? '500')));

    let driver;
    try {
      driver = await assignDriver();
    } catch (err) {
      if (err.message === 'No drivers available') {
        return res.status(503).json({ error: 'No drivers available' });
      }
      throw err;
    }

    const ride = new Ride({
      userId: req.user.userId,
      driverId: driver._id,
      pickupLocation,
      dropLocation,
      rideType,
      status: 'confirmed'
    });
    await ride.save();

    return res.status(201).json({
      bookingId: ride._id,
      driverName: driver.name,
      vehicleNumber: driver.vehicleNumber,
      rideType,
      status: 'confirmed'
    });
  } catch (err) {
    next(err);
  }
}

async function getCurrentRide(req, res, next) {
  try {
    const ride = await Ride.findOne({ userId: req.user.userId, status: 'confirmed' })
      .populate('driverId', 'name vehicleNumber')
      .sort({ createdAt: -1 });

    if (!ride) {
      return res.status(404).json({ error: 'No active ride found' });
    }

    return res.status(200).json({
      bookingId: ride._id,
      pickupLocation: ride.pickupLocation,
      dropLocation: ride.dropLocation,
      rideType: ride.rideType,
      driverName: ride.driverId.name,
      vehicleNumber: ride.driverId.vehicleNumber,
      status: ride.status
    });
  } catch (err) {
    next(err);
  }
}

async function cancelRide(req, res, next) {
  try {
    const { bookingId } = req.params;

    const ride = await Ride.findById(bookingId);
    if (!ride) {
      return res.status(404).json({ error: 'Ride not found' });
    }

    if (ride.userId.toString() !== req.user.userId.toString()) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (ride.status !== 'confirmed') {
      return res.status(400).json({ error: 'Only confirmed rides can be cancelled' });
    }

    ride.status = 'cancelled';
    await ride.save();
    await releaseDriver(ride.driverId);

    return res.status(200).json({ bookingId: ride._id, status: 'cancelled' });
  } catch (err) {
    next(err);
  }
}

async function getRideHistory(req, res, next) {
  try {
    const rides = await Ride.find({ userId: req.user.userId })
      .populate('driverId', 'name vehicleNumber')
      .sort({ createdAt: -1 });

    const history = rides.map(ride => ({
      bookingId: ride._id,
      pickupLocation: ride.pickupLocation,
      dropLocation: ride.dropLocation,
      rideType: ride.rideType,
      driverName: ride.driverId.name,
      vehicleNumber: ride.driverId.vehicleNumber,
      status: ride.status,
      createdAt: ride.createdAt
    }));

    return res.status(200).json(history);
  } catch (err) {
    next(err);
  }
}

module.exports = { bookRide, getCurrentRide, cancelRide, getRideHistory };
