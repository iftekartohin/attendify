const crypto = require('crypto');

// 6-character course join code (like Google Classroom). Unambiguous
// alphabet: no 0/O, 1/I/L, so students can read it off the board.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const generateJoinCode = () => Array.from(
  crypto.randomBytes(6),
  (b) => ALPHABET[b % ALPHABET.length],
).join('');

// Generate a code that no other course uses. `Course` is passed in to
// avoid a circular require with the model.
const generateUniqueJoinCode = async (Course) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = generateJoinCode();
    // eslint-disable-next-line no-await-in-loop
    if (!(await Course.exists({ joinCode: code }))) return code;
  }
  throw new Error('Could not generate a unique join code.');
};

// Existing courses (created before join codes) get one lazily on read.
const ensureJoinCode = async (Course, course) => {
  if (course && !course.joinCode) {
    course.joinCode = await generateUniqueJoinCode(Course);
    await course.save();
  }
  return course;
};

module.exports = { generateJoinCode, generateUniqueJoinCode, ensureJoinCode };
