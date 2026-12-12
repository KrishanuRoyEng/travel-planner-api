const express = require('express');
const {
  getDestinations,
  getDestinationById,
  createDestination,
  updateDestination,
  deleteDestination,
  uploadDestinationImages
} = require('../controllers/destinationController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { uploadDestinationImages: uploadImagesMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

// public
router.get('/', getDestinations);
router.get('/:id', getDestinationById);

// admin only
router.post('/', protect, authorize('admin'), createDestination);
router.put('/:id', protect, authorize('admin'), updateDestination);
router.delete('/:id', protect, authorize('admin'), deleteDestination);
router.post('/:id/images', protect, authorize('admin'), uploadImagesMiddleware, uploadDestinationImages);

module.exports = router;
