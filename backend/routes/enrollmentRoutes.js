const express = require('express');
const { enroll, joinWithCode, myEnrollments, unenroll } = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();
router.use(protect, authorize('student'));
router.get('/my', myEnrollments);
router.post('/join', authLimiter, joinWithCode); // rate-limited: join codes are guessable
router.post('/:courseId', enroll);
router.delete('/:courseId', unenroll);
module.exports = router;
