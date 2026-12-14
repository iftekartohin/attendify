const mongoose = require('mongoose');

// All "extra module" collections live in this one file to keep the project
// beginner-friendly. Each model is a simple, readable schema.
const { Schema } = mongoose;
const ref = (name, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });

const Notification = mongoose.model('Notification', new Schema({
  userId: ref('User'),
  type: { type: String, default: 'info' }, // session|low-attendance|leave|notice|assignment|order|message|quiz|marks
  title: { type: String, required: true },
  body: { type: String, default: '' },
  link: { type: String, default: '' },
  read: { type: Boolean, default: false },
}, { timestamps: true }));

const Leave = mongoose.model('Leave', new Schema({
  studentId: ref('User'),
  courseId: ref('Course'),
  fromDate: { type: Date, required: true },
  toDate: { type: Date, required: true },
  reason: { type: String, required: true, trim: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  teacherNote: { type: String, default: '' },
}, { timestamps: true }));

const Notice = mongoose.model('Notice', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  body: { type: String, default: '', trim: true },
  comments: [{ userId: ref('User'), name: String, text: String, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true }));

const Material = mongoose.model('Material', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  link: { type: String, default: '', trim: true },
  description: { type: String, default: '', trim: true },
}, { timestamps: true }));

const Assignment = mongoose.model('Assignment', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  deadline: { type: Date, required: true },
  totalMarks: { type: Number, default: 10 },
  submissions: [{
    studentId: ref('User'),
    text: { type: String, default: '' },
    link: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now },
    marks: { type: Number, default: null },
    feedback: { type: String, default: '' },
  }],
}, { timestamps: true }));

const Quiz = mongoose.model('Quiz', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  questions: [{
    question: { type: String, required: true },
    options: [{ type: String }],
    correctIndex: { type: Number, required: true },
  }],
  attempts: [{
    studentId: ref('User'),
    answers: [{ type: Number }],
    score: { type: Number, required: true },
    total: { type: Number, required: true },
    submittedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true }));

const Mark = mongoose.model('Mark', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  studentId: ref('User'),
  type: { type: String, enum: ['CT', 'Assignment', 'Midterm', 'Final', 'Quiz', 'Other'], default: 'CT' },
  title: { type: String, required: true, trim: true },
  obtained: { type: Number, required: true },
  total: { type: Number, required: true },
}, { timestamps: true }));

const ForumPost = mongoose.model('ForumPost', new Schema({
  courseId: ref('Course'),
  authorId: ref('User'),
  authorName: String,
  authorRole: String,
  title: { type: String, required: true, trim: true },
  body: { type: String, default: '', trim: true },
  replies: [{ authorId: ref('User'), authorName: String, authorRole: String, text: String, createdAt: { type: Date, default: Date.now } }],
}, { timestamps: true }));

const Message = mongoose.model('Message', new Schema({
  fromId: ref('User'),
  toId: ref('User'),
  text: { type: String, required: true, trim: true },
  read: { type: Boolean, default: false },
}, { timestamps: true }));

const Routine = mongoose.model('Routine', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  day: { type: String, enum: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], required: true },
  startTime: { type: String, required: true }, // "10:00"
  endTime: { type: String, required: true },
  room: { type: String, default: '' },
}, { timestamps: true }));

const Exam = mongoose.model('Exam', new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  date: { type: Date, required: true },
  time: { type: String, default: '' },
  room: { type: String, default: '' },
}, { timestamps: true }));

const Todo = mongoose.model('Todo', new Schema({
  userId: ref('User'),
  title: { type: String, required: true, trim: true },
  dueDate: { type: Date, default: null },
  done: { type: Boolean, default: false },
}, { timestamps: true }));

const Book = mongoose.model('Book', new Schema({
  title: { type: String, required: true, trim: true },
  author: { type: String, default: '', trim: true },
  category: { type: String, default: 'General', trim: true },
  copies: { type: Number, default: 1 },
  available: { type: Number, default: 1 },
}, { timestamps: true }));

const BookIssue = mongoose.model('BookIssue', new Schema({
  bookId: ref('Book'),
  studentId: ref('User'),
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
  issuedAt: { type: Date, default: null },
  returnedAt: { type: Date, default: null },
}, { timestamps: true }));

const Event = mongoose.model('Event', new Schema({
  teacherId: ref('User'),
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  date: { type: Date, default: null },
  venue: { type: String, default: '', trim: true },
  club: { type: String, default: '', trim: true },
}, { timestamps: true }));

const Feedback = mongoose.model('Feedback', new Schema({
  courseId: ref('Course'),
  studentId: ref('User'),
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, default: '', trim: true },
}, { timestamps: true }));
Feedback.schema.index({ courseId: 1, studentId: 1 }, { unique: true });

const MenuItem = mongoose.model('MenuItem', new Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  price: { type: Number, required: true },
  emoji: { type: String, default: '🍽️' },
  category: { type: String, default: 'Main', trim: true },
  soldOut: { type: Boolean, default: false },
  // Optional stock quantity: null = unlimited (previous behaviour).
  // When set, ordering decrements it; at 0 the item shows Sold Out.
  stock: { type: Number, default: null, min: 0 },
}, { timestamps: true }));

// Canteen payment settings (single document, key = 'canteen').
// Numbers are set by the teacher/canteen manager; demo seed uses clearly
// labelled placeholder numbers that must be replaced before real use.
const CanteenSettings = mongoose.model('CanteenSettings', new Schema({
  key: { type: String, unique: true, default: 'canteen' },
  bkashNumber: { type: String, default: '', trim: true },
  nagadNumber: { type: String, default: '', trim: true },
  accountName: { type: String, default: 'Campus Canteen', trim: true },
  deliveryFee: { type: Number, default: 20, min: 0 },
}, { timestamps: true }));

const Order = mongoose.model('Order', new Schema({
  studentId: ref('User'),
  items: [{ itemId: ref('MenuItem'), name: String, price: Number, qty: Number }],
  total: { type: Number, required: true },
  pickupTime: { type: String, default: '' },
  // Pickup from canteen, or delivery to classroom/hostel (Cash on Delivery).
  fulfilment: { type: String, enum: ['pickup', 'delivery'], default: 'pickup' },
  deliveryLocation: { type: String, default: '', trim: true },
  deliveryFee: { type: Number, default: 0 },
  subtotal: { type: Number, default: 0 },
  // 'Cash'/'bKash' kept in the enum so orders created before this feature
  // still validate; new orders always store lowercase cash/bkash/nagad.
  paymentMethod: { type: String, enum: ['cash', 'bkash', 'nagad', 'Cash', 'bKash'], default: 'cash' },
  paymentStatus: { type: String, enum: ['unpaid', 'pending_verification', 'paid'], default: 'unpaid' },
  transactionId: { type: String, default: '', trim: true, uppercase: true },
  paymentNote: { type: String, default: '', trim: true },
  paidAt: { type: Date, default: null },
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['Received', 'Preparing', 'Ready', 'Out for delivery', 'Delivered', 'Completed', 'Cancelled'], default: 'Received' },
  pickupCode: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, default: null },
}, { timestamps: true }));

module.exports = {
  Notification, Leave, Notice, Material, Assignment, Quiz, Mark, ForumPost,
  Message, Routine, Exam, Todo, Book, BookIssue, Event, Feedback, MenuItem, Order, CanteenSettings,
};
