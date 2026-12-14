const express = require('express');
const { markAttendance, manualCorrection, resetDevice, myAttendance, attendanceByCourse } = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.post('/mark', authorize('student'), markAttendance);
router.post('/manual', authorize('teacher'), manualCorrection);
router.post('/reset-device/:studentId', authorize('teacher'), resetDevice);
router.get('/my', authorize('student'), myAttendance);
router.get('/course/:courseId', authorize('teacher'), attendanceByCourse);
module.exports = router;
