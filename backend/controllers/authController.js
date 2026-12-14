const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const User = require('../models/User');
const { generateJwt } = require('../utils/token');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

// POST /api/auth/register  (students only — role from the request is ignored)
const registerStudent = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (!isNonEmptyString(name) || !isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Name, email and password are required.' });
    }
    if (name.trim().length > 100) return res.status(400).json({ message: 'Name is too long.' });
    if (!EMAIL_RE.test(email.trim())) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });

    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({ name: name.trim(), email: email.trim(), passwordHash, role: 'student' });
    return res.status(201).json({ token: generateJwt(user), user: user.toSafeObject() });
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

// GET /api/auth/me
const getMe = (req, res) => res.json({ user: req.user.toSafeObject() });


// PUT /api/auth/profile - edit own profile (name, student ID, semester, section, photo)
const updateProfile = async (req, res, next) => {
  try {
    const { name, studentId, semester, section, photo } = req.body || {};
    if (name) req.user.name = String(name).trim();
    if (studentId !== undefined) req.user.studentId = String(studentId).trim();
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

// GET /api/auth/id-card - digital ID card data + QR code
const idCard = async (req, res, next) => {
  try {
    const payload = JSON.stringify({
      app: 'Attendify', id: String(req.user._id), name: req.user.name,
      email: req.user.email, role: req.user.role, studentId: req.user.studentId || '',
    });
    const qrCode = await QRCode.toDataURL(payload, { width: 240, margin: 2 });
    return res.json({ user: req.user.toSafeObject(), qrCode });
  } catch (error) { next(error); }
};

module.exports = { registerStudent, login, getMe, updateProfile, idCard };

