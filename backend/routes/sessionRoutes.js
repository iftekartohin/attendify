const express = require('express');
const { startSession, rotateSession, livePresentList, stopSession, sessionsByCourse } = require('../controllers/sessionController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect, authorize('teacher'));
router.post('/', startSession);
router.post('/:id/rotate', rotateSession);
router.get('/:id/live', livePresentList);
router.patch('/:id/stop', stopSession);
router.get('/course/:courseId', sessionsByCourse);
module.exports = router;
