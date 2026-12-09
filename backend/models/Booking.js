const mongoose = require('mongoose');
const crypto = require('crypto');

const lineSchema = new mongoose.Schema({ key: String, label: String, amount: Number }, { _id: false });

const bookingSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    name: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    pickupLocation: { type: String, trim: true },
    startDate: { type: Date }, // pickup day (UTC midnight)
    endDate: { type: Date }, // return day, exclusive
    days: Number,
    rate: Number,
    lines: [lineSchema],
    total: Number,
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    cancelledAt: Date,

    // Legacy single-day bookings (pre-redesign) stored these instead.
    bookingDate: String,
    price: Number,
  },
  { timestamps: true }
);

bookingSchema.index({ vehicleId: 1, status: 1, startDate: 1, endDate: 1 });

bookingSchema.statics.newReference = function newReference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  return 'CB-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
};

module.exports = mongoose.model('Booking', bookingSchema);
