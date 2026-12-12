const mongoose = require('mongoose');

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const isValidObjectId = (id) => {
  // isValid() returns true for any 12 char string too, so also compare the string form
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
};

const isValidEmail = (email) => {
  return typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email.trim());
};

// Number("") is 0 and Number(true) is 1, which we don't want, so handle those first
const toNumber = (value) => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean' || Array.isArray(value)) {
    return NaN;
  }
  return Number(value);
};

// returns a Date or null if it is not a valid date
const parseDate = (value) => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? null : date;
};

// we only care about the day, not the time, so normalise to 00:00 UTC
const startOfDay = (date) => {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const daysBetween = (start, end) => Math.round((end - start) / DAY_IN_MS);

// user input must be escaped before using it in a RegExp (prevents regex injection)
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parsePositiveInt = (value, name, defaultValue) => {
  if (value === undefined) return defaultValue;
  const number = toNumber(value);
  if (!Number.isInteger(number) || number < 1) {
    const AppError = require('./AppError');
    throw new AppError(`${name} must be a positive whole number`, 400);
  }
  return number;
};

module.exports = {
  isValidObjectId,
  isValidEmail,
  toNumber,
  parseDate,
  startOfDay,
  daysBetween,
  escapeRegex,
  parsePositiveInt
};
