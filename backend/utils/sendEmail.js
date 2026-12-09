const nodemailer = require('nodemailer');
const config = require('../config');

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  return transporter;
}

/**
 * Send an email. In "log" mode (the default without credentials, and always in tests)
 * the message is printed instead of sent, so development never emails real people.
 */
async function sendEmail(to, subject, html) {
  if (config.mailMode !== 'smtp') {
    if (config.env === 'test') sendEmail.outbox.push({ to, subject, html });
    else console.log(`[mail:log] to=${to} subject="${subject}"`);
    return { logged: true };
  }
  return getTransporter().sendMail({
    from: `"Carbook" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
}

// Messages captured in tests (never populated outside NODE_ENV=test).
sendEmail.outbox = [];

module.exports = sendEmail;
