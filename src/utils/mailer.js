const nodemailer = require('nodemailer');

let transporter;

const getTransporter = () => {
  if (transporter) {
    return transporter;
  }

  const host = process.env.MAIL_HOST;
  const port = Number(process.env.MAIL_PORT || 587);
  const user = process.env.MAIL_USER;
  const password = process.env.MAIL_PASSWORD;

  if (!host || !user || !password) {
    throw new Error('Konfigurasi email belum lengkap. Isi MAIL_HOST, MAIL_PORT, MAIL_USER, dan MAIL_PASSWORD untuk Mailtrap.');
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass: password,
    },
  });

  return transporter;
};

const sendMail = async ({ to, subject, text, html }) => {
  const activeTransporter = getTransporter();

  return activeTransporter.sendMail({
    from: process.env.MAIL_FROM || process.env.MAIL_USER,
    to,
    subject,
    text,
    html,
  });
};

module.exports = {
  getTransporter,
  sendMail,
};