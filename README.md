# Travel & Trip Planner API

REST API for a travel planning app. Admins manage destinations, customers create trips and plan day-by-day itineraries, and the API can fetch current weather for a city using Open-Meteo.

**Stack:** Node.js, Express, MongoDB (Mongoose), JWT, bcryptjs, Multer, Cloudinary, Axios

## Features

- JWT authentication with role-based access (`admin`, `customer`)
- Destination CRUD with pagination, filtering, searching and sorting
- Multiple image upload for destinations (Multer + Cloudinary), profile image upload
- Trips linked to users and destinations (`populate()`), customers can only access their own trips
- Itinerary management with date and day-number validation
- Weather lookup (geocoding + forecast) with timeout and error handling
- Centralized error handling, consistent JSON responses
- MongoDB indexes on frequently queried fields

## Project Structure

```
travel-planner-api/
├── config/          db.js, cloudinary.js, axios.js
├── controllers/     auth, destination, trip, weather
├── middleware/      auth, role, upload, error
├── models/          User, Destination, Trip
├── routes/          auth, profile, destination, trip, weather
├── services/        cloudinary, weather, destination (query building + validation)
├── utils/           AppError, asyncHandler, validators
├── uploads/         temp folder for multer (files are deleted after upload)
├── postman/         Postman collection
├── seedAdmin.js     creates the first admin user
├── app.js
└── server.js
```

## Installation

1. Clone the project and install dependencies
   ```bash
   npm install
   ```
2. Copy the env file and fill in your values
   ```bash
   cp .env.example .env
   ```
   You need a MongoDB connection string, a JWT secret and your Cloudinary credentials.
3. Create the first admin (public registration only creates customers)
   ```bash
   npm run seed:admin
   ```
4. Start the server
   ```bash
   npm run dev     # nodemon
   npm start       # plain node
   ```
Server runs on `http://localhost:5000` by default.

## Environment Variables

| Variable | Description |
|----------|-------------|
| PORT | Server port |
| NODE_ENV | `development` or `production` (production hides 500 error details) |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET / JWT_EXPIRES_IN | JWT signing secret and expiry |
| CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET | Cloudinary credentials |
| GEOCODING_API_URL / WEATHER_API_URL | Open-Meteo endpoints |
| EXTERNAL_API_TIMEOUT | Axios timeout in ms (default 5000) |
| ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD | Used by the admin seed script |

## Response Format

Success:
```json
{ "success": true, "message": "...", "data": {} }
```
Error:
```json
{ "success": false, "message": "..." }
```
Protected routes need the header `Authorization: Bearer <token>`.

## API Documentation

### Auth & Profile

| Method | Endpoint | Access | Body / Notes |
|--------|----------|--------|--------------|
| POST | /api/auth/register | Public | `name`, `email`, `password` (min 6). Role is always `customer` |
| POST | /api/auth/login | Public | `email`, `password`. Returns user + token |
| GET | /api/profile | Authenticated | |
| PUT | /api/profile | Authenticated | `name` and/or `email` |
| POST | /api/profile/image | Authenticated | form-data, field `image` (jpg/png/webp, max 2MB) |

### Destinations

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /api/destinations | Public |
| GET | /api/destinations/:id | Public |
| POST | /api/destinations | Admin |
| PUT | /api/destinations/:id | Admin |
| DELETE | /api/destinations/:id | Admin |
| POST | /api/destinations/:id/images | Admin (form-data, field `images`, up to 5 files, max 5MB each) |

Create body:
```json
{
  "name": "Darjeeling",
  "country": "India",
  "state": "West Bengal",
  "description": "Hill station famous for tea gardens",
  "category": "mountain",
  "estimatedBudget": 15000,
  "bestSeason": "March to May",
  "latitude": 27.036,
  "longitude": 88.2627
}
```
`category` is one of `beach, mountain, historical, adventure, city`.

**List query params**

| Param | Example | Notes |
|-------|---------|-------|
| page, limit | `page=1&limit=10` | limit max 50 |
| category | `category=mountain` | |
| country | `country=India` | case-insensitive exact match |
| minBudget, maxBudget | `minBudget=5000&maxBudget=25000` | |
| search | `search=Darjeeling` | matches name or country |
| sortBy, order | `sortBy=estimatedBudget&order=asc` | sortBy: `name`, `estimatedBudget`, `createdAt`. order: `asc`/`desc` |

The response includes `pagination: { total, page, limit, totalPages }`. Only `active` destinations are listed publicly. A destination that has trips cannot be deleted (set it to `inactive` instead).

### Trips

| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/trips | Customer |
| GET | /api/trips | Customer (own trips) / Admin (all trips) |
| GET | /api/trips/:id | Owner / Admin |
| PUT | /api/trips/:id | Owner |
| DELETE | /api/trips/:id | Owner |

Create body:
```json
{
  "title": "Darjeeling Winter Trip",
  "destination_id": "<destination id>",
  "startDate": "2026-12-10",
  "endDate": "2026-12-15",
  "numberOfTravelers": 2,
  "estimatedBudget": 30000
}
```
- `user_id` is taken from the token, never from the body
- `endDate` cannot be earlier than `startDate`
- Changing trip dates fails if an existing itinerary item would fall outside the new range
- `GET /api/trips` supports `page`, `limit` and `status` (`planned, ongoing, completed, cancelled`)

### Itinerary

| Method | Endpoint | Access |
|--------|----------|--------|
| POST | /api/trips/:id/itinerary | Owner |
| PUT | /api/trips/:id/itinerary/:itemId | Owner |
| DELETE | /api/trips/:id/itinerary/:itemId | Owner |

```json
{
  "day": 1,
  "date": "2026-12-10",
  "title": "Visit Tiger Hill",
  "description": "Visit the sunrise viewpoint",
  "notes": "Leave early in the morning"
}
```
Rules: the date must be inside the trip dates, and `day` must match the date (day 1 = start date, day 2 = the next day, and so on). Several activities can share the same day.

### Weather

| Method | Endpoint | Access |
|--------|----------|--------|
| GET | /api/weather?city=Darjeeling | Authenticated |

```json
{
  "success": true,
  "message": "Weather fetched successfully",
  "data": {
    "location": { "name": "Darjeeling", "country": "India", "state": "West Bengal", "latitude": 27.04, "longitude": 88.26 },
    "current": {
      "temperature_2m": 18.5,
      "relative_humidity_2m": 65,
      "wind_speed_10m": 8.2,
      "weather_code": 3,
      "condition": "Overcast",
      "time": "2026-12-12T10:00"
    },
    "units": { "temperature_2m": "°C", "relative_humidity_2m": "%", "wind_speed_10m": "km/h" }
  }
}
```

| Situation | Status |
|-----------|--------|
| Missing or invalid `city` | 400 |
| City not found | 404 |
| External API error response | 502 |
| Network failure | 503 |
| Timeout | 504 |

Internal errors from Open-Meteo are logged on the server only and are never sent to the client.

## Security Notes

- Passwords are hashed with bcrypt and never returned (`select: false` plus a `toJSON` transform)
- Role and user id always come from the verified token, not the request body
- Request bodies are whitelisted field by field, so clients can't set `role`, `images`, `user_id` etc.
- Query params are validated; sorting uses an allow-list; search text is regex-escaped
- ObjectIds are validated before any query
- Uploads: only jpg/png/webp (mimetype and extension checked) with size limits
- Secrets live in `.env` (which is git-ignored)

## Testing with Postman

Import `postman/travel-planner-api.postman_collection.json`. Run the folders in order:
login requests save `customerToken` / `adminToken`, create requests save `destinationId`, `tripId` and `itemId`. For the "another user's trip" request, register a second customer and paste their token into the `otherCustomerToken` collection variable. For the upload requests, pick image files in the form-data fields.
