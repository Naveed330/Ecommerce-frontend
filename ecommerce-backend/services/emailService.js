const nodemailer = require('nodemailer');

function getPrimaryEmail(value) {
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  return normalized
    .split('|')
    .map((entry) => entry.trim())
    .find(Boolean) || '';
}

function getEmailConfig() {
  const receiverFallback = getPrimaryEmail(process.env.ALERT_RECEIVER_EMAIL);
  const user = process.env.ALERT_EMAIL_USER || process.env.ALERT_SENDER_EMAIL || receiverFallback;
  const pass = process.env.ALERT_EMAIL_PASSWORD || '';
  const from = process.env.ALERT_FROM_EMAIL || user || receiverFallback;

  return {
    user,
    pass,
    from,
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
  };
}

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  const config = getEmailConfig();
  if (!config.user || !config.pass) {
    throw new Error('Email credentials are not configured. Set ALERT_EMAIL_USER/ALERT_SENDER_EMAIL and ALERT_EMAIL_PASSWORD.');
  }

  transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  return transporter;
}

async function sendEmail({ to, subject, html, text = '' }) {
  if (!to || !subject || !html) {
    throw new Error('to, subject, and html are required to send email');
  }

  const config = getEmailConfig();

  const mail = await getTransporter().sendMail({
    from: config.from,
    to,
    subject,
    html,
    text,
  });

  return mail;
}

module.exports = {
  sendEmail,
  getEmailConfig,
};
