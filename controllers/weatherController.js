const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { fetchWeatherByCity } = require('../services/weatherService');

// GET /api/weather?city=Darjeeling
const getWeather = asyncHandler(async (req, res) => {
  const { city } = req.query;

  // ?city=a&city=b makes it an array, so check the type too
  if (typeof city !== 'string' || city.trim().length < 2 || city.trim().length > 100) {
    throw new AppError('city is required and must be between 2 and 100 characters', 400);
  }

  const data = await fetchWeatherByCity(city.trim());

  res.json({
    success: true,
    message: 'Weather fetched successfully',
    data
  });
});

module.exports = { getWeather };
