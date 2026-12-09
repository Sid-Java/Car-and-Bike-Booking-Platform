// Transactional emails in the Carbook identity: ivory, near-black, one burnt-orange accent.
const escape = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const day = (d) =>
  new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const frame = (title, body) => `
<div style="background:#F4EFE6;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#15120F">
  <div style="max-width:560px;margin:0 auto;background:#FBF8F2;border:1px solid #E2DACB;border-radius:16px;overflow:hidden">
    <div style="padding:20px 28px;border-bottom:1px solid #E2DACB;font-weight:800;letter-spacing:.04em">carbook<span style="color:#C2410C">.</span></div>
    <div style="padding:28px">
      <h1 style="font-size:24px;line-height:1.2;margin:0 0 16px">${title}</h1>
      ${body}
    </div>
  </div>
</div>`;

const row = (k, v) =>
  `<tr><td style="padding:6px 0;color:#5B544B">${k}</td><td style="padding:6px 0;text-align:right;font-weight:600">${v}</td></tr>`;

const registrationEmail = (name) => ({
  subject: 'Welcome to Carbook',
  html: frame(
    `Welcome, ${escape(name)}.`,
    `<p style="line-height:1.6;margin:0">Your account is ready. Search cars and bikes, book in a few taps, and manage every trip from <strong>My bookings</strong>.</p>`
  ),
});

const bookingConfirmationEmail = (booking, vehicle) => ({
  subject: `Booking confirmed · ${booking.reference}`,
  html: frame(
    `You’re booked: ${escape(vehicle.brand)} ${escape(vehicle.name)}`,
    `<table style="width:100%;border-collapse:collapse;font-size:15px">
      ${row('Reference', escape(booking.reference))}
      ${booking.pickupLocation ? row('Pickup', escape(booking.pickupLocation)) : ''}
      ${row('Pickup date', day(booking.startDate))}
      ${row('Return date', day(booking.endDate))}
      ${(booking.lines || []).map((l) => row(escape(l.label), inr(l.amount))).join('')}
      <tr><td style="padding:12px 0 0;border-top:1px solid #E2DACB;font-weight:800">Total</td>
          <td style="padding:12px 0 0;border-top:1px solid #E2DACB;text-align:right;font-weight:800;color:#C2410C">${inr(booking.total)}</td></tr>
    </table>
    <p style="line-height:1.6;color:#5B544B;margin:20px 0 0">You can view or cancel this booking any time before pickup from My bookings.</p>`
  ),
});

const bookingCancellationEmail = (booking, vehicle) => ({
  subject: `Booking cancelled · ${booking.reference || ''}`.trim(),
  html: frame(
    'Your booking was cancelled',
    `<table style="width:100%;border-collapse:collapse;font-size:15px">
      ${booking.reference ? row('Reference', escape(booking.reference)) : ''}
      ${row('Vehicle', `${escape(vehicle?.brand || '')} ${escape(vehicle?.name || 'Vehicle')}`)}
      ${booking.startDate ? row('Dates', `${day(booking.startDate)} → ${day(booking.endDate)}`) : ''}
    </table>`
  ),
});

const passwordResetEmail = (name, link, minutes) => ({
  subject: 'Reset your Carbook password',
  html: frame(
    'Reset your password',
    `<p style="line-height:1.6;margin:0 0 20px">Hi ${escape(name)}, we got a request to reset the password for your Carbook account. The link works once and expires in ${minutes} minutes.</p>
    <p style="margin:0 0 24px"><a href="${escape(link)}" style="display:inline-block;background:#C2410C;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">Choose a new password</a></p>
    <p style="line-height:1.6;margin:0;color:#5B544B;font-size:14px">If you didn’t ask for this, ignore this email. Your password stays the same.</p>`
  ),
});

const passwordChangedEmail = (name) => ({
  subject: 'Your Carbook password was changed',
  html: frame(
    'Password changed',
    `<p style="line-height:1.6;margin:0">Hi ${escape(name)}, the password for your Carbook account was just changed and you were signed out on other devices. If this wasn’t you, reset your password right away.</p>`
  ),
});

module.exports = { registrationEmail, bookingConfirmationEmail, bookingCancellationEmail, passwordResetEmail, passwordChangedEmail };
