// Single source of truth for what a rental costs. Used by quotes, bookings and emails.
const config = require('../config');

function quote(vehicle, days, pricing = config.pricing) {
  const rate = Number(vehicle.price) || 0;
  const rental = rate * days;
  const lines = [
    { key: 'rental', label: `₹${rate.toLocaleString('en-IN')} × ${days} day${days === 1 ? '' : 's'}`, amount: rental },
  ];
  for (const fee of pricing.fees) {
    lines.push({
      key: fee.label.toLowerCase().replace(/\s+/g, '-'),
      label: `${fee.label} (${fee.percent}%)`,
      amount: Math.round((rental * fee.percent) / 100),
    });
  }
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  return { currency: pricing.currency, rate, days, lines, total };
}

module.exports = { quote };
