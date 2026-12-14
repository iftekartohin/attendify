const express = require('express');
const { teacherOverview, teacherCourseReport, studentOverview, defaulterList, exportCsv, exportPdf } = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.get('/teacher/overview', authorize('teacher'), teacherOverview);
router.get('/teacher/course/:courseId', authorize('teacher'), teacherCourseReport);
router.get('/teacher/course/:courseId/defaulters', authorize('teacher'), defaulterList);
router.get('/teacher/course/:courseId/export.csv', authorize('teacher'), exportCsv);
router.get('/teacher/course/:courseId/export.pdf', authorize('teacher'), exportPdf);
router.get('/student/overview', authorize('student'), studentOverview);
module.exports = router;
