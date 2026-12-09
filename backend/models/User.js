// backend/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { isValidEmail } = require('../lib/email');
const { passwordTooLong } = require('../lib/password');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    trim: true,
    lowercase: true,
    validate: { validator: isValidEmail, message: 'Please enter a valid email' }
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  phone: {
    type: String,
    trim: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  refreshToken: {
    type: String
  },
  // Password reset: only a SHA-256 hash of the emailed token is stored, so a database leak can't be used to reset passwords.
  resetTokenHash: {
    type: String,
    index: { sparse: true }
  },
  resetTokenExpires: {
    type: Date
  },
  passwordChangedAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastLogin: {
    type: Date
  }
});

// Hash password before saving
// Mongoose 9 no longer passes next() to pre hooks: return to continue, throw to abort.
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  // Last line of defence for any code path that sets a password (routes, seed scripts).
  if (passwordTooLong(this.password)) throw new Error('Password is longer than 72 bytes');
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive fields when converting to JSON
userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.resetTokenHash;
  delete obj.resetTokenExpires;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
