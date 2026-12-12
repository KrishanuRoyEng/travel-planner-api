const fs = require('fs');
const AppError = require('../utils/AppError');

// 404 for unknown routes
const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// delete temp files multer saved, if the request failed before they were uploaded
const cleanupTempFiles = (req) => {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);

  files.forEach((file) => {
    fs.unlink(file.path, () => {}); // ignore errors, file may already be deleted
  });
};

// centralized error handler, every error in the app ends up here
const errorHandler = (err, req, res, next) => {
  cleanupTempFiles(req);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';

  // invalid ObjectId / bad cast
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  }

  // mongoose schema validation
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  // duplicate key (e.g. email already used)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `A record with this ${field} already exists`;
  }

  // jwt errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token, please login again';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired, please login again';
  }

  // multer errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') message = 'File is too large';
    else if (err.code === 'LIMIT_UNEXPECTED_FILE') message = 'Too many files or wrong field name';
    else message = err.message;
  }

  // bad json body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  }

  // unexpected bugs: log them, but do not leak details to the client
  if (statusCode === 500) {
    console.error('Unexpected error:', err);
    if (process.env.NODE_ENV === 'production') {
      message = 'Internal server error';
    }
  }

  res.status(statusCode).json({
    success: false,
    message
  });
};

module.exports = { notFound, errorHandler };
