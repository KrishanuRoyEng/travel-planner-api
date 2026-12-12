const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidEmail } = require('../utils/validators');
const { uploadImage } = require('../services/cloudinaryService');

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // validate input
  if (typeof name !== 'string' || !name.trim()) {
    throw new AppError('Name is required', 400);
  }
  if (!isValidEmail(email)) {
    throw new AppError('A valid email is required', 400);
  }
  if (typeof password !== 'string' || password.length < 6) {
    throw new AppError('Password must be at least 6 characters', 400);
  }

  const existingUser = await User.findOne({ email: email.trim().toLowerCase() });
  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  // role is NOT taken from the body, public registration always creates a customer
  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
    role: 'customer'
  });

  res.status(201).json({
    success: true,
    message: 'Registered successfully',
    data: {
      user,
      token: generateToken(user._id)
    }
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!isValidEmail(email) || typeof password !== 'string' || !password) {
    throw new AppError('Email and password are required', 400);
  }

  // password has select:false so we have to ask for it explicitly
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');

  // same message for both cases so attackers can't find out which emails exist
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.status !== 'active') {
    throw new AppError('Your account is inactive. Please contact support', 403);
  }

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user,
      token: generateToken(user._id)
    }
  });
});

// GET /api/profile
const getProfile = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Profile fetched successfully',
    data: req.user
  });
});

// PUT /api/profile
const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const user = req.user;

  // only name and email can be changed here (role/status/password are not allowed)
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      throw new AppError('Name must be a non-empty string', 400);
    }
    user.name = name.trim();
  }

  if (email !== undefined) {
    if (!isValidEmail(email)) {
      throw new AppError('A valid email is required', 400);
    }
    const newEmail = email.trim().toLowerCase();

    if (newEmail !== user.email) {
      const emailTaken = await User.findOne({ email: newEmail });
      if (emailTaken) {
        throw new AppError('Email is already in use', 409);
      }
      user.email = newEmail;
    }
  }

  if (name === undefined && email === undefined) {
    throw new AppError('Provide name or email to update', 400);
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: user
  });
});

// POST /api/profile/image
const uploadProfilePicture = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload an image (field name: image)', 400);
  }

  const imageUrl = await uploadImage(req.file.path, 'profiles');

  req.user.profileImage = imageUrl;
  await req.user.save();

  res.json({
    success: true,
    message: 'Profile image uploaded successfully',
    data: { profileImage: imageUrl }
  });
});

module.exports = { register, login, getProfile, updateProfile, uploadProfilePicture };
