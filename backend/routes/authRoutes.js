const express = require('express');
const { registerStudent, login, getMe, updateProfile, idCard } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.post('/register', authLimiter, registerStudent); // strict rate limit
router.post('/login', authLimiter, login); // strict rate limit
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.get('/id-card', protect, idCard);
module.exports = router;
