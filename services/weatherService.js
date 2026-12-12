const externalApi = require('../config/axios');
const AppError = require('../utils/AppError');

const GEOCODING_URL = process.env.GEOCODING_API_URL || 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = process.env.WEATHER_API_URL || 'https://api.open-meteo.com/v1/forecast';

// WMO weather codes used by open-meteo
const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow fall',
  73: 'Moderate snow fall',
  75: 'Heavy snow fall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail'
};

// Converts any axios error into a safe AppError.
// The real error is only logged on the server, the client gets a generic message.
const handleExternalError = (error, serviceName) => {
  if (error instanceof AppError) return error;

  console.error(`[${serviceName}] external API error:`, error.code || '', error.message);

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new AppError('The weather service took too long to respond, please try again', 504);
  }
  if (error.response) {
    // external server replied with 4xx / 5xx
    return new AppError('The weather service is currently unavailable', 502);
  }
  if (error.request) {
    // request was sent but nothing came back (network down, DNS failure etc.)
    return new AppError('Could not reach the weather service, please try again later', 503);
  }
  return new AppError('Something went wrong while fetching weather data', 500);
};

// step 1: city name -> coordinates
const getCoordinates = async (city) => {
  try {
    const response = await externalApi.get(GEOCODING_URL, {
      params: { name: city, count: 1, language: 'en', format: 'json' }
    });

    const results = response.data && response.data.results;

    // open-meteo doesn't send an error for unknown cities, it just has no "results"
    if (!results || results.length === 0) {
      throw new AppError(`No location found for "${city}"`, 404);
    }

    const place = results[0];
    return {
      name: place.name,
      country: place.country,
      state: place.admin1,
      latitude: place.latitude,
      longitude: place.longitude
    };
  } catch (error) {
    throw handleExternalError(error, 'geocoding');
  }
};

// step 2: coordinates -> current weather
const getCurrentWeather = async (latitude, longitude) => {
  try {
    const response = await externalApi.get(WEATHER_URL, {
      params: {
        latitude,
        longitude,
        current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code'
      }
    });

    if (!response.data || !response.data.current) {
      throw new AppError('The weather service returned an unexpected response', 502);
    }

    return {
      current: response.data.current,
      units: response.data.current_units
    };
  } catch (error) {
    throw handleExternalError(error, 'weather');
  }
};

const fetchWeatherByCity = async (city) => {
  const location = await getCoordinates(city);
  const { current, units } = await getCurrentWeather(location.latitude, location.longitude);

  return {
    location,
    current: {
      temperature_2m: current.temperature_2m,
      relative_humidity_2m: current.relative_humidity_2m,
      wind_speed_10m: current.wind_speed_10m,
      weather_code: current.weather_code,
      condition: WEATHER_CODES[current.weather_code] || 'Unknown',
      time: current.time
    },
    units: {
      temperature_2m: units && units.temperature_2m,
      relative_humidity_2m: units && units.relative_humidity_2m,
      wind_speed_10m: units && units.wind_speed_10m
    }
  };
};

module.exports = { fetchWeatherByCity };
