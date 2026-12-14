const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const QRCode = require('qrcode');
const User = require('../models/User');
const { generateJwt } = require('../utils/token');
const { verifyGoogleIdToken } = require('../utils/googleAuth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

// POST /api/auth/register
// Open role-choice registration (demo choice): choosing Teacher, Student
// or Canteen Manager creates that active account immediately with the
// person's own ID/email/password.
const registerStudent = async (req, res, next) => {
  try {
    const { name, email, password, studentId, teacherId, managerId } = req.body || {};
    const requested = req.body && req.body.role !== undefined ? req.body.role : 'student';
    if (!['teacher', 'student', 'canteen'].includes(requested)) {
      return res.status(400).json({ message: 'Role must be teacher, student or canteen.' });
    }
    if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Name, email and password are required.' });
    }
    if (name.trim().length > 100) return res.status(400).json({ message: 'Name is too long.' });
    if (!EMAIL_RE.test(email.trim())) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });

    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });

    const passwordHash = await bcrypt.hash(String(password), 10);
    const cleanId = (v) => (typeof v === 'string' ? v.trim().slice(0, 30) : '');
    const user = await User.create({
      name: name.trim(), email: email.trim(), passwordHash, role: requested,
      requestedRole: null,
      approvalStatus: 'approved',
      studentId: requested === 'student' ? cleanId(studentId) : '',
      teacherId: requested === 'teacher' ? cleanId(teacherId || studentId) : '',
      managerId: requested === 'canteen' ? cleanId(managerId || studentId) : '',
    });
    return res.status(201).json({
      token: generateJwt(user),
      user: user.toSafeObject(),
      message: 'Account created.',
    });
  } catch (error) { next(error); }
};

// POST /api/auth/login  (teacher and student)
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
    if (!user || !(await user.comparePassword(String(password)))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.status !== 'active') return res.status(403).json({ message: 'This account is inactive.' });
    return res.json({ token: generateJwt(user), user: user.toSafeObject() });
  } catch (error) { next(error); }
};

// POST /api/auth/google  (Continue with Google)
// Existing account with that verified Gmail logs into its existing role
// (teacher/student/canteen). A brand-new Gmail becomes a STUDENT only —
// Google sign-in can never create a teacher or canteen manager.
const googleLogin = async (req, res, next) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ message: 'Google sign-in is not configured yet.' });
    }
    const { idToken } = req.body || {};
    if (!isNonEmptyString(idToken)) {
      return res.status(400).json({ message: 'Google credential is required.' });
    }
    let profile;
    try {
      profile = await verifyGoogleIdToken(idToken);
    } catch {
      return res.status(401).json({ message: 'Google sign-in failed. Please try again.' });
    }
    let user = await User.findOne({ email: profile.email });
    if (!user) {
      const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
      user = await User.create({
        name: (profile.name || profile.email.split('@')[0]).slice(0, 100),
        email: profile.email,
        passwordHash,
        role: 'student',
        googleId: profile.googleId,
      });
    } else if (!user.googleId) {
      user.googleId = profile.googleId;
      await user.save();
    }
    if (user.status !== 'active') return res.status(403).json({ message: 'This account is inactive.' });
    return res.json({ token: generateJwt(user), user: user.toSafeObject() });
  } catch (error) { next(error); }
};

// GET /api/auth/me
const getMe = (req, res) => res.json({ user: req.user.toSafeObject() });


// PUT /api/auth/profile - edit own profile (name, student ID, semester, section, photo)
const updateProfile = async (req, res, next) => {
  try {
    const { name, studentId, teacherId, managerId, semester, section, photo } = req.body || {};
    if (name) req.user.name = String(name).trim();
    if (studentId !== undefined) req.user.studentId = String(studentId).trim().slice(0, 30);
    if (teacherId !== undefined) req.user.teacherId = String(teacherId).trim().slice(0, 30);
    if (managerId !== undefined) req.user.managerId = String(managerId).trim().slice(0, 30);
    if (semester !== undefined) req.user.semester = String(semester).trim();
    if (section !== undefined) req.user.section = String(section).trim();
    if (photo !== undefined) {
      if (photo && !String(photo).startsWith('data:image/')) {
        return res.status(400).json({ message: 'Photo must be an image.' });
      }
      if (photo && String(photo).length > 700000) {
        return res.status(400).json({ message: 'Photo is too large. Please choose a smaller image.' });
      }
      req.user.photo = photo || '';
    }
    await req.user.save();
    return res.json({ message: 'Profile updated.', user: req.user.toSafeObject() });
  } catch (error) { next(error); }
};

// Load the logged-in user including the password hash (select:false field).
const loadSelfWithPassword = (req) => User.findById(req.user._id).select('+passwordHash');

// PUT /api/auth/email - change own email (current password required).
// Lets a teacher/canteen manager switch from a demo email to their own
// Gmail; Google sign-in then matches the new email. Token stays valid
// (it carries the user id), a fresh token is returned anyway.
const changeEmail = async (req, res, next) => {
  try {
    const { currentPassword } = req.body || {};
    const newEmail = String((req.body || {}).newEmail || (req.body || {}).email || '').trim().toLowerCase();
    if (!isNonEmptyString(currentPassword)) {
      return res.status(400).json({ message: 'Current password is required.' });
    }
    if (!EMAIL_RE.test(newEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const user = await loadSelfWithPassword(req);
    if (!user || !(await user.comparePassword(String(currentPassword)))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    if (newEmail === user.email) {
      return res.status(400).json({ message: 'This is already your email address.' });
    }
    const exists = await User.findOne({ email: newEmail, _id: { $ne: user._id } });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });
    user.email = newEmail;
    user.googleId = ''; // re-link on next Google sign-in with the new Gmail
    await user.save();
    return res.json({ message: 'Email updated.', token: generateJwt(user), user: user.toSafeObject() });
  } catch (error) { next(error); }
};

// PUT /api/auth/password - change own password (current password required)
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!isNonEmptyString(currentPassword) || !isNonEmptyString(newPassword)) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    const user = await loadSelfWithPassword(req);
    if (!user || !(await user.comparePassword(String(currentPassword)))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save();
    return res.json({ message: 'Password updated.', token: generateJwt(user), user: user.toSafeObject() });
  } catch (error) { next(error); }
};

// GET /api/auth/id-card - digital ID card data + QR code
const idCard = async (req, res, next) => {
  try {
    const payload = JSON.stringify({
      app: 'Attendify', id: String(req.user._id), name: req.user.name,
      email: req.user.email, role: req.user.role, studentId: req.user.studentId || '', teacherId: req.user.teacherId || '', managerId: req.user.managerId || '',
    });
    const qrCode = await QRCode.toDataURL(payload, { width: 240, margin: 2 });
    return res.json({ user: req.user.toSafeObject(), qrCode });
  } catch (error) { next(error); }
};

module.exports = { registerStudent, login, googleLogin, getMe, updateProfile, changeEmail, changePassword, idCard };

