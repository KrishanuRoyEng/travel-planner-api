const Destination = require('../models/Destination');
const Trip = require('../models/Trip');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidObjectId } = require('../utils/validators');
const { buildListQuery, cleanDestinationData } = require('../services/destinationService');
const { uploadMultipleImages } = require('../services/cloudinaryService');

const MAX_IMAGES_PER_DESTINATION = 10;

// small helper so we don't repeat the id check everywhere
const checkId = (id) => {
  if (!isValidObjectId(id)) {
    throw new AppError('Invalid destination id', 400);
  }
};

// GET /api/destinations
const getDestinations = asyncHandler(async (req, res) => {
  const { filter, sort, page, limit, skip } = buildListQuery(req.query);

  const [destinations, total] = await Promise.all([
    Destination.find(filter).sort(sort).skip(skip).limit(limit),
    Destination.countDocuments(filter)
  ]);

  res.json({
    success: true,
    message: 'Destinations fetched successfully',
    data: destinations,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  });
});

// GET /api/destinations/:id
const getDestinationById = asyncHandler(async (req, res) => {
  checkId(req.params.id);

  const destination = await Destination.findById(req.params.id);
  if (!destination || destination.status !== 'active') {
    throw new AppError('Destination not found', 404);
  }

  res.json({
    success: true,
    message: 'Destination fetched successfully',
    data: destination
  });
});

// POST /api/destinations  (admin)
const createDestination = asyncHandler(async (req, res) => {
  const data = cleanDestinationData(req.body, false);

  const destination = await Destination.create(data);

  res.status(201).json({
    success: true,
    message: 'Destination created successfully',
    data: destination
  });
});

// PUT /api/destinations/:id  (admin)
const updateDestination = asyncHandler(async (req, res) => {
  checkId(req.params.id);

  const data = cleanDestinationData(req.body, true);

  const destination = await Destination.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true
  });

  if (!destination) {
    throw new AppError('Destination not found', 404);
  }

  res.json({
    success: true,
    message: 'Destination updated successfully',
    data: destination
  });
});

// DELETE /api/destinations/:id  (admin)
const deleteDestination = asyncHandler(async (req, res) => {
  checkId(req.params.id);

  const destination = await Destination.findById(req.params.id);
  if (!destination) {
    throw new AppError('Destination not found', 404);
  }

  // don't delete a destination that trips are still pointing to
  const tripCount = await Trip.countDocuments({ destination_id: destination._id });
  if (tripCount > 0) {
    throw new AppError(
      `Cannot delete, ${tripCount} trip(s) use this destination. Set its status to inactive instead`,
      409
    );
  }

  await destination.deleteOne();

  res.json({
    success: true,
    message: 'Destination deleted successfully'
  });
});

// POST /api/destinations/:id/images  (admin)
const uploadDestinationImages = asyncHandler(async (req, res) => {
  checkId(req.params.id);

  if (!req.files || req.files.length === 0) {
    throw new AppError('Please upload at least one image (field name: images)', 400);
  }

  const destination = await Destination.findById(req.params.id);
  if (!destination) {
    // temp files are cleaned up by the error middleware
    throw new AppError('Destination not found', 404);
  }

  if (destination.images.length + req.files.length > MAX_IMAGES_PER_DESTINATION) {
    throw new AppError(`A destination can have at most ${MAX_IMAGES_PER_DESTINATION} images`, 400);
  }

  const imageUrls = await uploadMultipleImages(req.files, 'destinations');

  destination.images.push(...imageUrls);
  await destination.save();

  res.json({
    success: true,
    message: 'Images uploaded successfully',
    data: destination
  });
});

module.exports = {
  getDestinations,
  getDestinationById,
  createDestination,
  updateDestination,
  deleteDestination,
  uploadDestinationImages
};
