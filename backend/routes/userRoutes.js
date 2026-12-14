const express = require('express');
const { listUsers, updateUserRole } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
// Manage Users is teacher-only: promote/demote registered users.
router.use(protect, authorize('teacher'));
router.get('/', listUsers);
router.patch('/:id/role', updateUserRole);
module.exports = router;
