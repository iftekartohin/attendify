const mongoose = require('mongoose');
const User = require('../models/User');
const { parsePagination } = require('../utils/pagination');

const ROLES = ['teacher', 'student', 'canteen'];
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/users?search=&page=&limit=  (teacher only)
// Lists registered users so a teacher can promote a person who registered
// with their own email/password (as a student) to teacher/canteen manager,
// or demote them back to student.
const listUsers = async (req, res, next) => {
  try {
    const pg = parsePagination(req, { defaultLimit: 20 });
    const search = String(req.query.search || '').trim();
    const filter = search
      ? { $or: [
          { name: new RegExp(escapeRegExp(search), 'i') },
          { email: new RegExp(escapeRegExp(search), 'i') },
        ] }
      : {};
    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      pg.apply(User.find(filter).sort({ createdAt: -1 })),
    ]);
    return res.json({
      users: users.map((u) => u.toSafeObject()),
      pagination: pg.meta(total, users.length),
    });
  } catch (error) { next(error); }
};

// PATCH /api/users/:id/role  (teacher only)  { role }
// Safety: a teacher cannot change their own role (no self-demote lockout).
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!ROLES.includes(role)) {
      return res.status(400).json({ message: 'Role must be teacher, student or canteen.' });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(403).json({ message: 'You cannot change your own role.' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    user.role = role;
    await user.save();
    return res.json({ message: `Role updated to ${role}.`, user: user.toSafeObject() });
  } catch (error) { next(error); }
};

module.exports = { listUsers, updateUserRole };
