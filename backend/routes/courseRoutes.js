const express = require('express');
const { createCourse, getCourses, getCourse, updateCourse, deleteCourse, getEnrolledStudents } = require('../controllers/courseController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect, authorize('teacher', 'student')); // canteen role has no course access
router.route('/').get(getCourses).post(authorize('teacher'), createCourse);
router.get('/:id/students', authorize('teacher'), getEnrolledStudents);
router.route('/:id').get(getCourse).put(authorize('teacher'), updateCourse).delete(authorize('teacher'), deleteCourse);
module.exports = router;
