const mongoose = require('mongoose');

const attendanceSessionSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Weighted periods: the teacher selects "Periods today" (1, 2 or 3)
    // when starting the QR session — a 3-credit course is e.g. 2 periods
    // one day + 1 period another day, sometimes 3 in one day. One scan
    // credits the student with the full periodCount. dateKey is the
    // class date (Asia/Dhaka). Extra sessions on the same day are
    // allowed (extra class), each with its own weight.
    dateKey: { type: String, default: null }, // 'YYYY-MM-DD'
    periodCount: { type: Number, default: 1, min: 1, max: 3 },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date, default: null },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    // Only the SHA-256 hash of the QR token is stored, never the plain token.
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    // Rotating QR: token changes every 15s. Previous token stays valid for a
    // short 5-second grace period so a scan in progress does not fail.
    prevTokenHash: { type: String, default: null, select: false },
    prevTokenValidUntil: { type: Date, default: null },
    tokenRotatedAt: { type: Date, default: Date.now },
    // Optional classroom location check (anti-proxy).
    locationCheck: { type: Boolean, default: false },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    radiusMeters: { type: Number, default: 100 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AttendanceSession', attendanceSessionSchema);
