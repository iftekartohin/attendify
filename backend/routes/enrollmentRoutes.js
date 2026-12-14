const express = require('express');
const { enroll, myEnrollments, unenroll } = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect, authorize('student'));
router.get('/my', myEnrollments);
router.post('/:courseId', enroll);
router.delete('/:courseId', unenroll);
module.exports = router;
