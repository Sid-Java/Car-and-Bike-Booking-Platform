const mongoose = require('mongoose');

const CATEGORIES = ['car', 'bike'];

const vehicleSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    brand: { type: String, required: [true, 'Brand is required'], trim: true },
    category: { type: String, enum: CATEGORIES },
    // Body style shown as a filter: SUV, Hatchback, Sedan, Sports, Superbike, Cruiser…
    // Legacy documents stored this in `type` ("Car", "SUV", "bike"); see normalize().
    type: { type: String, trim: true },
    price: { type: Number, required: [true, 'Daily rate is required'], min: [1, 'Daily rate must be positive'] }, // per day, INR
    description: { type: String, trim: true, default: '' },
    seats: { type: Number, min: 1, max: 12 },
    transmission: { type: String, enum: ['Manual', 'Automatic'] },
    fuel: { type: String, enum: ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'] },
    engine: { type: String, trim: true }, // e.g. "1.5L turbo" or "998 cc"
    locations: { type: [String], default: [] }, // empty = available at every location
    image: { type: String }, // processed, consistently framed photo served from /images
    imageOriginal: { type: String },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false }, // shown as the homepage hero for its category
    illustrated: { type: Boolean, default: false }, // image is a studio illustration, not a photo
  },
  { timestamps: true }
);

vehicleSchema.index({ category: 1, active: 1, price: 1 });

const PAINT_KEYS = ['graphite', 'silver', 'white', 'red', 'blue', 'orange', 'green', 'sand', 'black', 'teal'];
function paintFor(id) {
  const hex = String(id || '').slice(-6);
  return PAINT_KEYS[(parseInt(hex, 16) || 0) % PAINT_KEYS.length];
}

// Present legacy and new documents in one shape.
function normalize(doc) {
  const v = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const legacyType = (v.type || '').trim();
  const category = v.category || (legacyType.toLowerCase() === 'bike' ? 'bike' : 'car');
  let bodyType = legacyType;
  if (!v.category && ['car', 'bike'].includes(legacyType.toLowerCase())) bodyType = '';
  return {
    _id: v._id,
    id: String(v._id),
    name: v.name,
    brand: v.brand,
    category,
    bodyType: bodyType || null,
    price: v.price,
    priceUnit: 'day',
    description: v.description || '',
    seats: v.seats || null,
    transmission: v.transmission || null,
    fuel: v.fuel || null,
    engine: v.engine || null,
    locations: v.locations || [],
    // Vehicles without a photo get a generated illustration (see GET /api/vehicles/illustration.svg).
    image:
      v.image ||
      `/api/vehicles/illustration.svg?c=${category}&b=${encodeURIComponent(bodyType || '')}&p=${paintFor(v._id)}`,
    active: v.active !== false,
    featured: !!v.featured,
    illustrated: !!v.illustrated || !v.image,
  };
}

module.exports = mongoose.model('Vehicle', vehicleSchema);
module.exports.normalize = normalize;
module.exports.CATEGORIES = CATEGORIES;
