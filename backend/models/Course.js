const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    courseName: { type: String, required: [true, 'Course name is required'], trim: true },
    courseCode: { type: String, required: [true, 'Course code is required'], trim: true, uppercase: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // 6-char join code students type to enroll (like Google Classroom).
    // Sparse unique: older courses may not have one until lazily backfilled.
    joinCode: { type: String, trim: true, uppercase: true, unique: true, sparse: true },
    // 3-credit course = 3 periods per week, split over class days by
    // schedulePattern (e.g. Sunday 2 periods + Tuesday 1 period, or all
    // 3 periods on one day). Attendance is taken per period.
    creditHours: { type: Number, default: 3, min: 1, max: 6 },
    schedulePattern: {
      type: [{
        _id: false,
        day: {
          type: String,
          enum: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          required: true,
        },
        periods: { type: Number, required: true, min: 1, max: 3 },
        startTime: { type: String, default: '', trim: true },
      }],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

courseSchema.index({ teacherId: 1, courseCode: 1 }, { unique: true });

module.exports = mongoose.model('Course', courseSchema);
