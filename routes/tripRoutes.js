const express = require('express');
const {
  createTrip,
  getTrips,
  getTripById,
  updateTrip,
  deleteTrip,
  addItineraryItem,
  updateItineraryItem,
  deleteItineraryItem
} = require('../controllers/tripController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

// admins can only read trips, only customers create/modify them
router.post('/', authorize('customer'), createTrip);
router.get('/', authorize('customer', 'admin'), getTrips);
router.get('/:id', authorize('customer', 'admin'), getTripById);
router.put('/:id', authorize('customer'), updateTrip);
router.delete('/:id', authorize('customer'), deleteTrip);

// itinerary
router.post('/:id/itinerary', authorize('customer'), addItineraryItem);
router.put('/:id/itinerary/:itemId', authorize('customer'), updateItineraryItem);
router.delete('/:id/itinerary/:itemId', authorize('customer'), deleteItineraryItem);

module.exports = router;
