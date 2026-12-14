const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['teacher', 'student', 'canteen'], required: true },
    // Role-choice registration: teacher/canteen applicants keep role
    // 'student' (no privileged access) until a teacher approves them.
    requestedRole: { type: String, enum: ['teacher', 'canteen', null], default: null },
    approvalStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    // Profile fields (editable from the Profile page)
    studentId: { type: String, trim: true, default: '' },
    teacherId: { type: String, trim: true, default: '' },
    managerId: { type: String, trim: true, default: '' },
    semester: { type: String, trim: true, default: '' },
    section: { type: String, trim: true, default: '' },
    photo: { type: String, default: '' }, // small data-URL image
    // Anti-proxy: first device used to mark attendance binds the account.
    deviceId: { type: String, default: null },
    // Google sign-in subject id (empty for password-only accounts).
    googleId: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

userSchema.methods.comparePassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toSafeObject = function () {
  return { id: this._id, _id: this._id, name: this.name, email: this.email, role: this.role, requestedRole: this.requestedRole || null, approvalStatus: this.approvalStatus || 'none', status: this.status, studentId: this.studentId || '', teacherId: this.teacherId || '', managerId: this.managerId || '', semester: this.semester || '', section: this.section || '', photo: this.photo || '', deviceBound: Boolean(this.deviceId), createdAt: this.createdAt };
};

module.exports = mongoose.model('User', userSchema);
