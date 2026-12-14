const crypto = require('crypto');
const QRCode = require('qrcode');
const { Book, BookIssue, Event, MenuItem, Order, CanteenSettings } = require('../models/Extras');
const { notify, notifyRoles } = require('../utils/notify');
const User = require('../models/User');
// Customer's own canteen page link depends on their role.
const customerLink = async (userId) => {
  const u = await User.findById(userId).select('role').lean();
  return u?.role === 'teacher' ? '/teacher/canteen' : '/student/canteen';
};
const { parsePagination } = require('../utils/pagination');

// Escape user search text before using it in a RegExp (search must be a
// plain substring match, never a user-supplied pattern).
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const wrap = (fn) => async (req, res, next) => { try { await fn(req, res, next); } catch (e) { next(e); } };

// ---------- library ----------
const listBooks = wrap(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const pattern = q ? new RegExp(escapeRegExp(q), 'i') : null;
  const filter = pattern ? { $or: [{ title: pattern }, { author: pattern }, { category: pattern }] } : {};
  const pg = parsePagination(req);
  const total = await Book.countDocuments(filter);
  const books = await pg.apply(Book.find(filter).sort({ title: 1 }));
  res.json({ books, pagination: pg.meta(total, books.length) });
});
const createBook = wrap(async (req, res) => {
  const { title, author, category, copies } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Book title is required.' });
  const n = Math.max(1, Math.min(1000, Number(copies) || 1));
  const book = await Book.create({ title, author, category, copies: n, available: n });
  res.status(201).json({ book });
});
const requestIssue = wrap(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) return res.status(404).json({ message: 'Book not found.' });
  const active = await BookIssue.findOne({ bookId: book._id, studentId: req.user._id, status: { $in: ['pending', 'approved'] } });
  if (active) return res.status(409).json({ message: 'You already have a pending/approved request for this book.' });
  const issue = await BookIssue.create({ bookId: book._id, studentId: req.user._id });
  res.status(201).json({ message: 'Issue request sent. Wait for approval.', issue });
});
const listIssues = wrap(async (req, res) => {
  const filter = req.user.role === 'student' ? { studentId: req.user._id } : {};
  const pg = parsePagination(req);
  const total = await BookIssue.countDocuments(filter);
  const issues = await pg.apply(BookIssue.find(filter)
    .populate('bookId', 'title author')
    .populate('studentId', 'name email studentId')
    .sort({ createdAt: -1 }));
  res.json({ issues, pagination: pg.meta(total, issues.length) });
});
const decideIssue = wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!['approved', 'rejected', 'returned'].includes(status)) return res.status(400).json({ message: 'Invalid status.' });
  const issue = await BookIssue.findById(req.params.id).populate('bookId');
  if (!issue) return res.status(404).json({ message: 'Issue request not found.' });
  const book = issue.bookId;
  if (status === 'approved') {
    if (issue.status !== 'pending') return res.status(400).json({ message: 'Only a pending request can be approved.' });
    if (book.available < 1) return res.status(400).json({ message: 'No copies available right now.' });
    book.available -= 1; await book.save();
    issue.issuedAt = new Date();
  }
  if (status === 'returned') {
    if (issue.status !== 'approved') return res.status(400).json({ message: 'Only an issued book can be returned.' });
    book.available = Math.min(book.copies, book.available + 1); await book.save();
    issue.returnedAt = new Date();
  }
  issue.status = status;
  await issue.save();
  await notify(issue.studentId, 'info', `Library: book ${status}`, book.title, '/student/campus');
  res.json({ message: `Book ${status}.`, issue });
});

// ---------- events ----------
const listEvents = wrap(async (req, res) => {
  const pg = parsePagination(req);
  const total = await Event.countDocuments();
  const events = await pg.apply(Event.find().sort({ date: 1, createdAt: -1 }));
  res.json({ events, pagination: pg.meta(total, events.length) });
});
const createEvent = wrap(async (req, res) => {
  const { title, description, date, venue, club } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title is required.' });
  const event = await Event.create({ teacherId: req.user._id, title, description, date: date || null, venue, club });
  res.status(201).json({ event });
});
const deleteEvent = wrap(async (req, res) => {
  const event = await Event.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!event) return res.status(404).json({ message: 'Event not found.' });
  await event.deleteOne();
  res.json({ message: 'Event deleted.' });
});

// ---------- canteen ----------
// Payment options:
//  - Cash on Delivery / cash at counter: order stays `unpaid` until the
//    canteen (or rider) marks it paid on handover.
//  - bKash / Nagad manual QR payment: student scans a QR containing the
//    canteen number + amount + order reference, pays in the bKash/Nagad
//    app, then submits the Transaction ID (TrxID). The canteen verifies
//    it in their app and marks the order paid. This is NOT the official
//    bKash/Nagad merchant gateway — no money moves through this server.
const DEMO_NUMBERS = ['01700000000', '01800000000'];
const PAYMENT_LABELS = { cash: 'Cash', bkash: 'bKash', nagad: 'Nagad' };
const normalizeMethod = (m) => {
  const v = String(m || 'cash').toLowerCase();
  return ['cash', 'bkash', 'nagad'].includes(v) ? v : 'cash';
};
const getSettingsDoc = async () => {
  let doc = await CanteenSettings.findOne({ key: 'canteen' });
  if (!doc) doc = await CanteenSettings.create({ key: 'canteen' });
  return doc;
};
const settingsView = (doc) => ({
  bkashNumber: doc.bkashNumber || '',
  nagadNumber: doc.nagadNumber || '',
  accountName: doc.accountName || 'Campus Canteen',
  deliveryFee: doc.deliveryFee || 0,
  // True while the seeded demo placeholder numbers are still in place.
  usingDemoNumbers: DEMO_NUMBERS.includes(doc.bkashNumber) || DEMO_NUMBERS.includes(doc.nagadNumber),
});
const getCanteenSettings = wrap(async (req, res) => {
  res.json({ settings: settingsView(await getSettingsDoc()) });
});
const updateCanteenSettings = wrap(async (req, res) => {
  const { bkashNumber, nagadNumber, accountName, deliveryFee } = req.body || {};
  const validNumber = (n) => n === '' || /^01[3-9]\d{8}$/.test(n);
  for (const [label, n] of [['bKash', bkashNumber], ['Nagad', nagadNumber]]) {
    if (n !== undefined && !validNumber(String(n).trim())) {
      return res.status(400).json({ message: `${label} number must be a valid 11-digit mobile number (01XXXXXXXXX) or empty.` });
    }
  }
  const doc = await getSettingsDoc();
  if (bkashNumber !== undefined) doc.bkashNumber = String(bkashNumber).trim();
  if (nagadNumber !== undefined) doc.nagadNumber = String(nagadNumber).trim();
  if (accountName !== undefined) doc.accountName = String(accountName).trim() || 'Campus Canteen';
  if (deliveryFee !== undefined) doc.deliveryFee = Math.max(0, Number(deliveryFee) || 0);
  await doc.save();
  res.json({ message: 'Payment settings saved.', settings: settingsView(doc) });
});

// Effective sold-out: manual toggle OR stock quantity reached 0.
const menuView = (item) => {
  const obj = item.toObject ? item.toObject() : { ...item };
  obj.stock = obj.stock === undefined ? null : obj.stock;
  obj.soldOut = Boolean(obj.soldOut) || obj.stock === 0;
  return obj;
};
// '' / null / undefined = unlimited stock; otherwise a whole number >= 0.
const parseStock = (v) => {
  if (v === undefined || v === null || v === '') return { ok: true, value: null };
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 100000) return { ok: false };
  return { ok: true, value: n };
};
const listMenu = wrap(async (req, res) => {
  const pg = parsePagination(req);
  const total = await MenuItem.countDocuments();
  const items = await pg.apply(MenuItem.find().sort({ category: 1, name: 1 }));
  res.json({ items: items.map(menuView), pagination: pg.meta(total, items.length) });
});
const createMenuItem = wrap(async (req, res) => {
  const { name, description, price, emoji, category, stock } = req.body || {};
  if (!name || price === undefined) return res.status(400).json({ message: 'Name and price are required.' });
  if (!Number.isFinite(Number(price)) || Number(price) <= 0) {
    return res.status(400).json({ message: 'Price must be a positive number.' });
  }
  const parsedStock = parseStock(stock);
  if (!parsedStock.ok) return res.status(400).json({ message: 'Stock must be a whole number (0 or more), or empty for unlimited.' });
  const item = await MenuItem.create({
    name, description, price: Number(price), emoji: emoji || '🍽️', category, stock: parsedStock.value,
  });
  res.status(201).json({ item: menuView(item) });
});
const updateMenuItem = wrap(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Menu item not found.' });
  ['name', 'description', 'emoji', 'category'].forEach((k) => { if (req.body[k] !== undefined) item[k] = req.body[k]; });
  if (req.body.price !== undefined) {
    if (!Number.isFinite(Number(req.body.price)) || Number(req.body.price) <= 0) {
      return res.status(400).json({ message: 'Price must be a positive number.' });
    }
    item.price = Number(req.body.price);
  }
  if (req.body.soldOut !== undefined) item.soldOut = Boolean(req.body.soldOut);
  if (req.body.stock !== undefined) {
    const parsedStock = parseStock(req.body.stock);
    if (!parsedStock.ok) return res.status(400).json({ message: 'Stock must be a whole number (0 or more), or empty for unlimited.' });
    item.stock = parsedStock.value;
    // Restocking clears the manual sold-out toggle.
    if (parsedStock.value === null || parsedStock.value > 0) item.soldOut = false;
  }
  await item.save();
  res.json({ item: menuView(item) });
});
const deleteMenuItem = wrap(async (req, res) => {
  const item = await MenuItem.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Menu item not found.' });
  await item.deleteOne();
  res.json({ message: 'Menu item deleted.' });
});

// Text payload encoded in the payment QR. It is a manual-payment QR
// (number + amount + reference), not an official gateway QR.
const paymentPayload = (method, number, amount, reference) => [
  `${PAYMENT_LABELS[method]} Payment — Campus Canteen`,
  `Number: ${number}`,
  `Amount: BDT ${amount}`,
  reference ? `Reference: ${reference}` : null,
  'Pay in the app, then submit your Transaction ID (TrxID) in Attendify.',
].filter(Boolean).join('\n');

// Checkout helper: QR for a given method + cart amount (before ordering).
const paymentQr = wrap(async (req, res) => {
  const method = normalizeMethod(req.body?.paymentMethod);
  const amount = Math.max(0, Number(req.body?.amount) || 0);
  if (method === 'cash') return res.status(400).json({ message: 'Cash payment does not need a QR code.' });
  const settings = settingsView(await getSettingsDoc());
  const number = method === 'bkash' ? settings.bkashNumber : settings.nagadNumber;
  if (!number) return res.status(400).json({ message: `The canteen has not set a ${PAYMENT_LABELS[method]} number yet. Please pay cash.` });
  const payload = paymentPayload(method, number, amount, '');
  res.json({
    paymentMethod: method, number, amount, accountName: settings.accountName,
    usingDemoNumbers: settings.usingDemoNumbers, payload,
    paymentQr: await QRCode.toDataURL(payload, { width: 260, margin: 2 }),
  });
});

const orderView = async (order, settings) => {
  const obj = order.toObject ? order.toObject() : { ...order };
  obj.paymentMethod = normalizeMethod(obj.paymentMethod);
  obj.paymentStatus = obj.paymentStatus || 'unpaid';
  obj.fulfilment = obj.fulfilment || 'pickup';
  obj.pickupQr = await QRCode.toDataURL(`ATTENDIFY-ORDER:${obj.pickupCode}`, { width: 220, margin: 2 });
  if (obj.paymentMethod !== 'cash' && obj.paymentStatus !== 'paid') {
    const number = obj.paymentMethod === 'bkash' ? settings.bkashNumber : settings.nagadNumber;
    obj.paymentNumber = number;
    obj.paymentAccountName = settings.accountName;
    obj.usingDemoNumbers = settings.usingDemoNumbers;
    if (number) {
      obj.paymentPayload = paymentPayload(obj.paymentMethod, number, obj.total, obj.pickupCode);
      obj.paymentQr = await QRCode.toDataURL(obj.paymentPayload, { width: 260, margin: 2 });
    }
  }
  return obj;
};

const validTrxId = (t) => /^[A-Za-z0-9]{6,20}$/.test(String(t || '').trim());

const createOrder = wrap(async (req, res) => {
  const { items, pickupTime, paymentMethod, transactionId, fulfilment, deliveryLocation } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ message: 'Your cart is empty.' });
  const method = normalizeMethod(paymentMethod);
  const isDelivery = fulfilment === 'delivery';
  if (isDelivery && !String(deliveryLocation || '').trim()) {
    return res.status(400).json({ message: 'Please write where to deliver (classroom / hostel room).' });
  }
  const settings = settingsView(await getSettingsDoc());
  if (method !== 'cash') {
    const number = method === 'bkash' ? settings.bkashNumber : settings.nagadNumber;
    if (!number) return res.status(400).json({ message: `The canteen has not set a ${PAYMENT_LABELS[method]} number yet. Please choose Cash on Delivery.` });
  }
  if (transactionId && !validTrxId(transactionId)) {
    return res.status(400).json({ message: 'Transaction ID (TrxID) looks invalid. Check it in your payment app.' });
  }
  // Aggregate duplicate cart lines so stock checks cannot be bypassed.
  const wanted = new Map();
  for (const line of items) {
    const qty = Math.max(1, Math.min(20, Number(line.qty) || 1));
    wanted.set(String(line.itemId), (wanted.get(String(line.itemId)) || 0) + qty);
  }
  const lines = [];
  const stockItems = [];
  let subtotal = 0;
  for (const [itemId, qty] of wanted) {
    // eslint-disable-next-line no-await-in-loop
    const item = await MenuItem.findById(itemId).catch(() => null);
    if (!item) return res.status(400).json({ message: 'A cart item no longer exists.' });
    if (item.soldOut || item.stock === 0) return res.status(400).json({ message: `"${item.name}" is sold out.` });
    if (item.stock !== null && item.stock !== undefined && qty > item.stock) {
      return res.status(400).json({ message: `Only ${item.stock} × "${item.name}" left in stock.` });
    }
    lines.push({ itemId: item._id, name: item.name, price: item.price, qty });
    if (item.stock !== null && item.stock !== undefined) stockItems.push({ item, qty });
    subtotal += item.price * qty;
  }
  // Decrement stock atomically; roll back if a concurrent order took it.
  const decremented = [];
  for (const { item, qty } of stockItems) {
    // eslint-disable-next-line no-await-in-loop
    const r = await MenuItem.updateOne(
      { _id: item._id, stock: { $gte: qty } }, { $inc: { stock: -qty } }
    );
    if (r.modifiedCount !== 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.all(decremented.map((d) => MenuItem.updateOne({ _id: d.item._id }, { $inc: { stock: d.qty } })));
      return res.status(400).json({ message: `"${item.name}" just sold out. Please check the menu again.` });
    }
    decremented.push({ item, qty });
  }
  const deliveryFee = isDelivery ? settings.deliveryFee : 0;
  const total = subtotal + deliveryFee;
  const order = await Order.create({
    studentId: req.user._id,
    items: lines,
    subtotal,
    deliveryFee,
    total,
    pickupTime: pickupTime || '',
    fulfilment: isDelivery ? 'delivery' : 'pickup',
    deliveryLocation: isDelivery ? String(deliveryLocation).trim() : '',
    paymentMethod: method,
    // Cash (on delivery / at counter) starts unpaid; QR payment with a
    // TrxID goes to pending verification, without one stays unpaid.
    paymentStatus: method !== 'cash' && transactionId ? 'pending_verification' : 'unpaid',
    transactionId: method !== 'cash' && transactionId ? String(transactionId).trim().toUpperCase() : '',
    pickupCode: crypto.randomBytes(4).toString('hex').toUpperCase(),
  });
  await notify(req.user._id, 'order', 'Order received', `Code ${order.pickupCode} · total ৳${total} · ${method === 'cash' ? 'Cash on Delivery' : PAYMENT_LABELS[method]}`, req.user.role === 'teacher' ? '/teacher/canteen' : '/student/canteen');
  // New-order alert ONLY for canteen manager account(s) (bell notification).
  // Teachers are customers here, so they do not get management alerts.
  const summary = lines.map((l) => `${l.name} ×${l.qty}`).join(', ');
  await notifyRoles(
    ['canteen'], 'order', 'New canteen order 🍽️',
    `${req.user.name}: ${summary} · total ৳${total}${isDelivery ? ` (incl. ৳${deliveryFee} delivery) · deliver to ${order.deliveryLocation}` : ' · pickup'} · code ${order.pickupCode}`,
    '/canteen'
  );
  res.status(201).json({ message: 'Order placed.', order: await orderView(order, settings) });
});
const listOrders = wrap(async (req, res) => {
  const filter = req.user.role === 'canteen' ? {} : { studentId: req.user._id };
  // Historical cap of 100 kept when no page is requested.
  const pg = parsePagination(req, { defaultLimit: 100 });
  const total = await Order.countDocuments(filter);
  const orders = await pg.apply(Order.find(filter).populate('studentId', 'name email').sort({ createdAt: -1 }));
  const settings = settingsView(await getSettingsDoc());
  const shaped = await Promise.all(orders.map((o) => orderView(o, settings)));
  res.json({ orders: shaped, pagination: pg.meta(total, shaped.length) });
});
const updateOrderStatus = wrap(async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Received', 'Preparing', 'Ready', 'Out for delivery', 'Delivered', 'Completed', 'Cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid order status.' });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (status === 'Out for delivery' && order.fulfilment !== 'delivery') {
    return res.status(400).json({ message: 'This is a pickup order, not delivery.' });
  }
  order.status = status;
  await order.save();
  await notify(order.studentId, 'order', `Order ${status}`, `Code ${order.pickupCode}`, await customerLink(order.studentId));
  const settings = settingsView(await getSettingsDoc());
  const warning = ['Completed', 'Delivered'].includes(status) && order.paymentStatus !== 'paid'
    ? 'Warning: this order is still UNPAID. Collect the cash / verify the TrxID.'
    : undefined;
  res.json({ message: `Order marked ${status}.`, warning, order: await orderView(order, settings) });
});
// Customer (teacher/student) submits the TrxID after paying by bKash/Nagad QR.
const submitTransaction = wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, studentId: req.user._id });
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (normalizeMethod(order.paymentMethod) === 'cash') {
    return res.status(400).json({ message: 'Cash orders are paid on delivery / at the counter — no TrxID needed.' });
  }
  if (order.paymentStatus === 'paid') return res.status(400).json({ message: 'This order is already paid.' });
  const trx = String(req.body?.transactionId || '').trim();
  if (!validTrxId(trx)) return res.status(400).json({ message: 'Please enter a valid Transaction ID (TrxID) from your payment app.' });
  order.transactionId = trx.toUpperCase();
  order.paymentStatus = 'pending_verification';
  order.paymentNote = '';
  await order.save();
  const settings = settingsView(await getSettingsDoc());
  res.json({ message: 'TrxID submitted. The canteen will verify it.', order: await orderView(order, settings) });
});
// Canteen manager verifies QR payment or collects cash on handover.
const decidePayment = wrap(async (req, res) => {
  const { action, note } = req.body || {};
  if (!['verify', 'reject', 'mark_paid'].includes(action)) {
    return res.status(400).json({ message: 'Invalid payment action.' });
  }
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (action === 'verify') {
    if (order.paymentStatus !== 'pending_verification' || !order.transactionId) {
      return res.status(400).json({ message: 'No TrxID is waiting for verification on this order.' });
    }
    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    order.verifiedBy = req.user._id;
    order.paymentNote = '';
  } else if (action === 'mark_paid') {
    // Cash collected at counter / on delivery (also an override for QR).
    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    order.verifiedBy = req.user._id;
    order.paymentNote = '';
  } else { // reject
    if (order.paymentStatus === 'paid') return res.status(400).json({ message: 'This order is already marked paid.' });
    order.paymentStatus = 'unpaid';
    order.paymentNote = String(note || 'Payment could not be verified. Please check the TrxID and submit again, or pay cash.').trim();
    order.paidAt = null;
    order.verifiedBy = null;
  }
  await order.save();
  await notify(order.studentId, 'order',
    order.paymentStatus === 'paid' ? 'Payment confirmed ✅' : 'Payment not verified',
    order.paymentStatus === 'paid' ? `Order ${order.pickupCode} · ৳${order.total} paid` : order.paymentNote,
    await customerLink(order.studentId));
  const settings = settingsView(await getSettingsDoc());
  res.json({
    message: order.paymentStatus === 'paid' ? 'Payment marked as paid.' : 'Payment rejected — order is unpaid again.',
    order: await orderView(order, settings),
  });
});
const rateOrder = wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, studentId: req.user._id });
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  order.rating = Math.max(1, Math.min(5, Number(req.body.rating) || 5));
  await order.save();
  const settings = settingsView(await getSettingsDoc());
  res.json({ message: 'Thanks for rating.', order: await orderView(order, settings) });
});
const salesSummary = wrap(async (req, res) => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const orders = await Order.find({ createdAt: { $gte: start }, status: { $ne: 'Cancelled' } }).lean();
  const byItem = {};
  const byPaymentMethod = {
    cash: { orders: 0, total: 0, paid: 0, unpaid: 0 },
    bkash: { orders: 0, total: 0, paid: 0, unpaid: 0 },
    nagad: { orders: 0, total: 0, paid: 0, unpaid: 0 },
  };
  let revenue = 0; let paidTotal = 0; let unpaidTotal = 0; let pendingTotal = 0;
  orders.forEach((o) => {
    revenue += o.total;
    const method = normalizeMethod(o.paymentMethod);
    const status = o.paymentStatus || 'unpaid';
    byPaymentMethod[method].orders += 1;
    byPaymentMethod[method].total += o.total;
    if (status === 'paid') { paidTotal += o.total; byPaymentMethod[method].paid += o.total; }
    else {
      unpaidTotal += o.total; byPaymentMethod[method].unpaid += o.total;
      if (status === 'pending_verification') pendingTotal += o.total;
    }
    o.items.forEach((i) => { byItem[i.name] = (byItem[i.name] || 0) + i.qty; });
  });
  res.json({
    date: start.toISOString().slice(0, 10),
    totalOrders: orders.length,
    revenue,
    paidTotal,
    unpaidTotal,
    pendingTotal,
    byPaymentMethod,
    topItems: Object.entries(byItem).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty),
  });
});

module.exports = {
  listBooks, createBook, requestIssue, listIssues, decideIssue,
  listEvents, createEvent, deleteEvent,
  listMenu, createMenuItem, updateMenuItem, deleteMenuItem,
  getCanteenSettings, updateCanteenSettings, paymentQr,
  createOrder, listOrders, updateOrderStatus, submitTransaction, decidePayment,
  rateOrder, salesSummary,
};
