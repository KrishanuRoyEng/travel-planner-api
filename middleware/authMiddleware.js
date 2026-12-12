const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// checks the JWT and attaches the logged in user to req.user
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Not authorized, token is missing', 401);
  }

  const token = authHeader.split(' ')[1];

  // throws JsonWebTokenError / TokenExpiredError if invalid, handled in errorMiddleware
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('The user for this token no longer exists', 401);
  }

  if (user.status !== 'active') {
    throw new AppError('Your account is inactive. Please contact support', 403);
  }

  req.user = user;
  next();
});

module.exports = { protect };
