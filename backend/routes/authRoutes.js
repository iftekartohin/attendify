const express = require('express');
const { registerStudent, login, googleLogin, getMe, updateProfile, changeEmail, changePassword, idCard } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.post('/register', authLimiter, registerStudent); // strict rate limit
router.post('/login', authLimiter, login); // strict rate limit
router.post('/google', authLimiter, googleLogin); // Continue with Google
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/email', protect, authLimiter, changeEmail); // own email, current password required
router.put('/password', protect, authLimiter, changePassword); // own password, current password required
router.get('/id-card', protect, idCard);
module.exports = router;
