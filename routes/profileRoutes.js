const express = require('express');
const { getProfile, updateProfile, uploadProfilePicture } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { uploadProfileImage } = require('../middleware/uploadMiddleware');

const router = express.Router();

// every profile route needs a logged in user
router.use(protect);

router.get('/', getProfile);
router.put('/', updateProfile);
router.post('/image', uploadProfileImage, uploadProfilePicture);

module.exports = router;
