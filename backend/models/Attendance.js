const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceSession', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    status: { type: String, enum: ['present', 'late', 'absent'], default: 'present' },
    // Weighted credit: equals the session's periodCount when present/late
    // (one scan on a 2-period day credits 2 attendances), 0 when absent.
    periodsCredited: { type: Number, default: 1, min: 0, max: 3 },
    source: { type: String, enum: ['qr', 'manual'], default: 'qr' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

attendanceSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
