const mongoose = require('mongoose');

const destinationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Destination name is required'],
      trim: true
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true
    },
    state: {
      type: String,
      trim: true
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true
    },
    category: {
      type: String,
      enum: ['beach', 'mountain', 'historical', 'adventure', 'city'],
      required: [true, 'Category is required']
    },
    estimatedBudget: {
      type: Number,
      required: [true, 'Estimated budget is required'],
      min: [0, 'Budget cannot be negative']
    },
    bestSeason: {
      type: String,
      trim: true
    },
    images: {
      type: [String], // cloudinary urls
      default: []
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: -180,
      max: 180
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active'
    }
  },
  { timestamps: true }
);

// indexes for the fields we search/filter/sort on
destinationSchema.index({ name: 1 });
destinationSchema.index({ country: 1 });
destinationSchema.index({ category: 1 });
destinationSchema.index({ estimatedBudget: 1 });

module.exports = mongoose.model('Destination', destinationSchema);
