const AppError = require('../utils/AppError');
const { toNumber, escapeRegex, parsePositiveInt } = require('../utils/validators');

const CATEGORIES = ['beach', 'mountain', 'historical', 'adventure', 'city'];
const STATUSES = ['active', 'inactive'];

// only these fields can be used for sorting (allow-list)
const SORT_FIELDS = ['name', 'estimatedBudget', 'createdAt'];

// Builds the mongo filter + sort + pagination from req.query.
// We never pass req.query directly to mongo, every value is validated first.
const buildListQuery = (query) => {
  const filter = { status: 'active' };

  const page = parsePositiveInt(query.page, 'page', 1);
  const limit = Math.min(parsePositiveInt(query.limit, 'limit', 10), 50);
  const skip = (page - 1) * limit;

  if (query.category !== undefined) {
    if (!CATEGORIES.includes(query.category)) {
      throw new AppError(`category must be one of: ${CATEGORIES.join(', ')}`, 400);
    }
    filter.category = query.category;
  }

  if (query.country !== undefined) {
    if (typeof query.country !== 'string' || !query.country.trim()) {
      throw new AppError('country must be a non-empty string', 400);
    }
    // exact match but case-insensitive
    filter.country = new RegExp(`^${escapeRegex(query.country.trim())}$`, 'i');
  }

  // budget range
  const budgetFilter = {};
  if (query.minBudget !== undefined) {
    const min = toNumber(query.minBudget);
    if (isNaN(min) || min < 0) throw new AppError('minBudget must be a number >= 0', 400);
    budgetFilter.$gte = min;
  }
  if (query.maxBudget !== undefined) {
    const max = toNumber(query.maxBudget);
    if (isNaN(max) || max < 0) throw new AppError('maxBudget must be a number >= 0', 400);
    budgetFilter.$lte = max;
  }
  if (budgetFilter.$gte !== undefined && budgetFilter.$lte !== undefined && budgetFilter.$gte > budgetFilter.$lte) {
    throw new AppError('minBudget cannot be greater than maxBudget', 400);
  }
  if (Object.keys(budgetFilter).length > 0) {
    filter.estimatedBudget = budgetFilter;
  }

  // search by name or country
  if (query.search !== undefined) {
    if (typeof query.search !== 'string' || !query.search.trim()) {
      throw new AppError('search must be a non-empty string', 400);
    }
    const searchRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ name: searchRegex }, { country: searchRegex }];
  }

  // sorting
  const sortBy = query.sortBy === undefined ? 'createdAt' : query.sortBy;
  if (!SORT_FIELDS.includes(sortBy)) {
    throw new AppError(`sortBy must be one of: ${SORT_FIELDS.join(', ')}`, 400);
  }
  const order = query.order === undefined ? 'desc' : query.order;
  if (!['asc', 'desc'].includes(order)) {
    throw new AppError('order must be asc or desc', 400);
  }
  const sort = { [sortBy]: order === 'asc' ? 1 : -1 };

  return { filter, sort, page, limit, skip };
};

// Validates and cleans the body for create (partial = false) and update (partial = true).
// Only whitelisted fields are copied, so users can't sneak in things like "images" or "_id".
const cleanDestinationData = (body, partial = false) => {
  const data = {};
  const errors = [];

  // required strings
  ['name', 'country', 'description'].forEach((field) => {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string' || !body[field].trim()) {
        errors.push(`${field} must be a non-empty string`);
      } else {
        data[field] = body[field].trim();
      }
    } else if (!partial) {
      errors.push(`${field} is required`);
    }
  });

  // optional strings
  ['state', 'bestSeason'].forEach((field) => {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        errors.push(`${field} must be a string`);
      } else {
        data[field] = body[field].trim();
      }
    }
  });

  // category
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) {
      errors.push(`category must be one of: ${CATEGORIES.join(', ')}`);
    } else {
      data.category = body.category;
    }
  } else if (!partial) {
    errors.push('category is required');
  }

  // numbers
  const budget = toNumber(body.estimatedBudget);
  if (body.estimatedBudget !== undefined) {
    if (isNaN(budget) || budget < 0) errors.push('estimatedBudget must be a number >= 0');
    else data.estimatedBudget = budget;
  } else if (!partial) {
    errors.push('estimatedBudget is required');
  }

  const lat = toNumber(body.latitude);
  if (body.latitude !== undefined) {
    if (isNaN(lat) || lat < -90 || lat > 90) errors.push('latitude must be a number between -90 and 90');
    else data.latitude = lat;
  } else if (!partial) {
    errors.push('latitude is required');
  }

  const lng = toNumber(body.longitude);
  if (body.longitude !== undefined) {
    if (isNaN(lng) || lng < -180 || lng > 180) errors.push('longitude must be a number between -180 and 180');
    else data.longitude = lng;
  } else if (!partial) {
    errors.push('longitude is required');
  }

  // status
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) errors.push('status must be active or inactive');
    else data.status = body.status;
  }

  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400);
  }

  if (partial && Object.keys(data).length === 0) {
    throw new AppError('No valid fields provided to update', 400);
  }

  return data;
};

module.exports = { buildListQuery, cleanDestinationData };
