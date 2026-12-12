const axios = require('axios');

// One shared axios instance for external APIs.
// The timeout is important, otherwise a slow external server can hang our request forever.
const externalApi = axios.create({
  timeout: Number(process.env.EXTERNAL_API_TIMEOUT) || 5000,
  headers: { Accept: 'application/json' }
});

module.exports = externalApi;
