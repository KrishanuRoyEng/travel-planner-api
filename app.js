const express = require('express');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const destinationRoutes = require('./routes/destinationRoutes');
const tripRoutes = require('./routes/tripRoutes');
const weatherRoutes = require('./routes/weatherRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// body parsers (limit the size so nobody can send a giant json body)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// simple health check
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Travel Planner API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/destinations', destinationRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/weather', weatherRoutes);

// these two must always stay at the bottom
app.use(notFound);
app.use(errorHandler);

module.exports = app;
