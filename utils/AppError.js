// Custom error class so we can send a proper status code from anywhere in the app
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // expected error (not a bug)
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
