const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const generateSessionToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const generateJwt = (user) => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in backend/.env');
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = { generateSessionToken, hashToken, generateJwt };
