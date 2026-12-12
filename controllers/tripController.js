const Trip = require('../models/Trip');
const Destination = require('../models/Destination');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  isValidObjectId,
  toNumber,
  parseDate,
  startOfDay,
  daysBetween,
  parsePositiveInt
} = require('../utils/validators');

const TRIP_STATUSES = ['planned', 'ongoing', 'completed', 'cancelled'];

// ---------------- helpers ----------------

// Validates a full set of trip fields and returns clean values.
// Used by both create and update (for update we merge old + new values first).
const validateTripData = async (data, checkDestination) => {
  const errors = [];

  if (typeof data.title !== 'string' || !data.title.trim()) {
    errors.push('title is required');
  } else if (data.title.trim().length > 100) {
    errors.push('title cannot be longer than 100 characters');
  }

  // destination
  if (!isValidObjectId(data.destination_id)) {
    errors.push('destination_id is not a valid id');
  } else if (checkDestination) {
    const destination = await Destination.findById(data.destination_id);
    if (!destination || destination.status !== 'active') {
      throw new AppError('Destination not found', 404);
    }
  }

  // dates
  const startRaw = parseDate(data.startDate);
  const endRaw = parseDate(data.endDate);
  let startDate;
  let endDate;

  if (!startRaw) errors.push('startDate must be a valid date');
  if (!endRaw) errors.push('endDate must be a valid date');

  if (startRaw && endRaw) {
    startDate = startOfDay(startRaw);
    endDate = startOfDay(endRaw);
    if (endDate < startDate) {
      errors.push('endDate cannot be earlier than startDate');
    }
  }

  const travelers = toNumber(data.numberOfTravelers);
  if (!Number.isInteger(travelers) || travelers < 1) {
    errors.push('numberOfTravelers must be a whole number of at least 1');
  }

  const budget = toNumber(data.estimatedBudget);
  if (isNaN(budget) || budget < 0) {
    errors.push('estimatedBudget must be a number >= 0');
  }

  if (data.status !== undefined && !TRIP_STATUSES.includes(data.status)) {
    errors.push(`status must be one of: ${TRIP_STATUSES.join(', ')}`);
  }

  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400);
  }

  return {
    title: data.title.trim(),
    destination_id: data.destination_id,
    startDate,
    endDate,
    numberOfTravelers: travelers,
    estimatedBudget: budget,
    status: data.status
  };
};

// Returns an error message (string) if the itinerary item is not valid
// for the given trip dates, otherwise returns null.
const getItineraryError = (item, tripStart, tripEnd) => {
  const day = toNumber(item.day);
  if (!Number.isInteger(day) || day < 1) {
    return 'day must be a whole number starting from 1';
  }

  const rawDate = parseDate(item.date);
  if (!rawDate) {
    return 'date must be a valid date';
  }
  const date = startOfDay(rawDate);

  if (date < tripStart || date > tripEnd) {
    return 'date must be within the trip start and end dates';
  }

  // day 1 = start date, day 2 = next day and so on
  const expectedDay = daysBetween(tripStart, date) + 1;
  if (day !== expectedDay) {
    return `day ${day} does not match the date, this date is day ${expectedDay} of the trip`;
  }

  if (typeof item.title !== 'string' || !item.title.trim()) {
    return 'title is required';
  }
  if (typeof item.description !== 'string' || !item.description.trim()) {
    return 'description is required';
  }
  if (item.notes !== undefined && item.notes !== null && typeof item.notes !== 'string') {
    return 'notes must be a string';
  }

  return null;
};

// finds the trip and makes sure it belongs to the logged in user
const findOwnedTrip = async (req) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid trip id', 400);
  }

  const trip = await Trip.findById(req.params.id);
  if (!trip) {
    throw new AppError('Trip not found', 404);
  }

  // user id always comes from the token, never from the request body
  if (trip.user_id.toString() !== req.user._id.toString()) {
    throw new AppError('You are not allowed to access this trip', 403);
  }

  return trip;
};

// ---------------- trip controllers ----------------

// POST /api/trips
const createTrip = asyncHandler(async (req, res) => {
  const cleaned = await validateTripData(
    {
      title: req.body.title,
      destination_id: req.body.destination_id,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      numberOfTravelers: req.body.numberOfTravelers,
      estimatedBudget: req.body.estimatedBudget
    },
    true
  );

  const trip = await Trip.create({
    ...cleaned,
    status: 'planned',
    user_id: req.user._id
  });

  await trip.populate('destination_id', 'name country category images');

  res.status(201).json({
    success: true,
    message: 'Trip created successfully',
    data: trip
  });
});

// GET /api/trips
const getTrips = asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 'page', 1);
  const limit = Math.min(parsePositiveInt(req.query.limit, 'limit', 10), 50);

  // customers only see their own trips, admins can see everything
  const filter = {};
  if (req.user.role === 'customer') {
    filter.user_id = req.user._id;
  }

  if (req.query.status !== undefined) {
    if (!TRIP_STATUSES.includes(req.query.status)) {
      throw new AppError(`status must be one of: ${TRIP_STATUSES.join(', ')}`, 400);
    }
    filter.status = req.query.status;
  }

  let query = Trip.find(filter)
    .populate('destination_id', 'name country category images')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (req.user.role === 'admin') {
    query = query.populate('user_id', 'name email');
  }

  const [trips, total] = await Promise.all([query, Trip.countDocuments(filter)]);

  res.json({
    success: true,
    message: 'Trips fetched successfully',
    data: trips,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  });
});

// GET /api/trips/:id
const getTripById = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid trip id', 400);
  }

  const trip = await Trip.findById(req.params.id)
    .populate('destination_id', 'name country state category estimatedBudget bestSeason images latitude longitude')
    .populate('user_id', 'name email');

  if (!trip) {
    throw new AppError('Trip not found', 404);
  }

  // populate changed user_id into an object, so read the _id from it
  const isOwner = trip.user_id._id.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You are not allowed to access this trip', 403);
  }

  res.json({
    success: true,
    message: 'Trip fetched successfully',
    data: trip
  });
});

// PUT /api/trips/:id
const updateTrip = asyncHandler(async (req, res) => {
  const trip = await findOwnedTrip(req);

  // merge old values with the new ones so partial updates work
  const merged = {
    title: req.body.title !== undefined ? req.body.title : trip.title,
    destination_id: req.body.destination_id !== undefined ? req.body.destination_id : trip.destination_id,
    startDate: req.body.startDate !== undefined ? req.body.startDate : trip.startDate,
    endDate: req.body.endDate !== undefined ? req.body.endDate : trip.endDate,
    numberOfTravelers:
      req.body.numberOfTravelers !== undefined ? req.body.numberOfTravelers : trip.numberOfTravelers,
    estimatedBudget: req.body.estimatedBudget !== undefined ? req.body.estimatedBudget : trip.estimatedBudget,
    status: req.body.status !== undefined ? req.body.status : trip.status
  };

  // only hit the database for the destination if it was actually changed
  const destinationChanged = req.body.destination_id !== undefined;
  const cleaned = await validateTripData(merged, destinationChanged);

  // if dates changed, existing itinerary items must still fit
  const datesChanged =
    cleaned.startDate.getTime() !== trip.startDate.getTime() ||
    cleaned.endDate.getTime() !== trip.endDate.getTime();

  if (datesChanged) {
    for (const item of trip.itinerary) {
      const problem = getItineraryError(item, cleaned.startDate, cleaned.endDate);
      if (problem) {
        throw new AppError(
          `Cannot change trip dates, itinerary item "${item.title}" would become invalid (${problem}). Update or remove it first`,
          400
        );
      }
    }
  }

  trip.set(cleaned);
  await trip.save();
  await trip.populate('destination_id', 'name country category images');

  res.json({
    success: true,
    message: 'Trip updated successfully',
    data: trip
  });
});

// DELETE /api/trips/:id
const deleteTrip = asyncHandler(async (req, res) => {
  const trip = await findOwnedTrip(req);
  await trip.deleteOne();

  res.json({
    success: true,
    message: 'Trip deleted successfully'
  });
});

// ---------------- itinerary controllers ----------------

// POST /api/trips/:id/itinerary
const addItineraryItem = asyncHandler(async (req, res) => {
  const trip = await findOwnedTrip(req);

  const problem = getItineraryError(req.body, trip.startDate, trip.endDate);
  if (problem) {
    throw new AppError(problem, 400);
  }

  trip.itinerary.push({
    day: Number(req.body.day),
    date: startOfDay(parseDate(req.body.date)),
    title: req.body.title.trim(),
    description: req.body.description.trim(),
    notes: req.body.notes ? req.body.notes.trim() : undefined
  });

  // keep the itinerary ordered by date
  trip.itinerary.sort((a, b) => a.date - b.date || a.day - b.day);

  await trip.save();

  res.status(201).json({
    success: true,
    message: 'Itinerary item added successfully',
    data: trip
  });
});

// PUT /api/trips/:id/itinerary/:itemId
const updateItineraryItem = asyncHandler(async (req, res) => {
  const trip = await findOwnedTrip(req);

  if (!isValidObjectId(req.params.itemId)) {
    throw new AppError('Invalid itinerary item id', 400);
  }

  const item = trip.itinerary.id(req.params.itemId);
  if (!item) {
    throw new AppError('Itinerary item not found', 404);
  }

  // merge with existing values so the client can send only what changed
  const merged = {
    day: req.body.day !== undefined ? req.body.day : item.day,
    date: req.body.date !== undefined ? req.body.date : item.date,
    title: req.body.title !== undefined ? req.body.title : item.title,
    description: req.body.description !== undefined ? req.body.description : item.description,
    notes: req.body.notes !== undefined ? req.body.notes : item.notes
  };

  const problem = getItineraryError(merged, trip.startDate, trip.endDate);
  if (problem) {
    throw new AppError(problem, 400);
  }

  item.set({
    day: Number(merged.day),
    date: startOfDay(parseDate(merged.date)),
    title: merged.title.trim(),
    description: merged.description.trim(),
    notes: merged.notes ? merged.notes.trim() : undefined
  });

  trip.itinerary.sort((a, b) => a.date - b.date || a.day - b.day);

  await trip.save();

  res.json({
    success: true,
    message: 'Itinerary item updated successfully',
    data: trip
  });
});

// DELETE /api/trips/:id/itinerary/:itemId
const deleteItineraryItem = asyncHandler(async (req, res) => {
  const trip = await findOwnedTrip(req);

  if (!isValidObjectId(req.params.itemId)) {
    throw new AppError('Invalid itinerary item id', 400);
  }

  const item = trip.itinerary.id(req.params.itemId);
  if (!item) {
    throw new AppError('Itinerary item not found', 404);
  }

  trip.itinerary.pull(req.params.itemId);
  await trip.save();

  res.json({
    success: true,
    message: 'Itinerary item deleted successfully',
    data: trip
  });
});

module.exports = {
  createTrip,
  getTrips,
  getTripById,
  updateTrip,
  deleteTrip,
  addItineraryItem,
  updateItineraryItem,
  deleteItineraryItem
};
