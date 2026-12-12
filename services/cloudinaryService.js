const fs = require('fs');
const cloudinary = require('../config/cloudinary');
const AppError = require('../utils/AppError');

// uploads one local file to cloudinary and returns its secure url
const uploadImage = async (filePath, folder) => {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: `travel-planner/${folder}`,
      resource_type: 'image'
    });
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload failed:', error.message);
    throw new AppError('Image upload failed, please try again later', 502);
  } finally {
    // always remove the temp file from /uploads
    fs.unlink(filePath, () => {});
  }
};

// upload many files in parallel, returns an array of urls
const uploadMultipleImages = async (files, folder) => {
  return Promise.all(files.map((file) => uploadImage(file.path, folder)));
};

module.exports = { uploadImage, uploadMultipleImages };
