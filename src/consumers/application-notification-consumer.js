require('dotenv').config();

const pool = require('../config/database');
const { consumeApplicationNotifications } = require('../utils/rabbitmq');
const { getTransporter, sendMail } = require('../utils/mailer');

const getApplicationNotificationData = async (applicationId) => {
  const query = `
    SELECT
      applications.id AS application_id,
      applications.created_at,
      applicant.email AS applicant_email,
      applicant.username AS applicant_name,
      owner.email AS owner_email,
      owner.username AS owner_name,
      jobs.title AS job_title
    FROM applications
    INNER JOIN users AS applicant ON applicant.id = applications.user_id
    INNER JOIN jobs ON jobs.id = applications.job_id
    INNER JOIN companies ON companies.id = jobs.company_id
    INNER JOIN users AS owner ON owner.id = companies.owner_id
    WHERE applications.id = $1
  `;

  const result = await pool.query(query, [applicationId]);

  if (result.rows.length === 0) {
    throw new Error('Data lamaran tidak ditemukan');
  }

  return result.rows[0];
};

const buildEmailContent = (data) => {
  const submittedAt = new Date(data.created_at).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const subject = `Lamaran baru untuk ${data.job_title}`;
  const text = [
    `Halo ${data.owner_name},`,
    '',
    `Ada lamaran baru untuk lowongan ${data.job_title}.`,
    `Email pelamar: ${data.applicant_email}`,
    `Nama pelamar: ${data.applicant_name}`,
    `Tanggal lamaran: ${submittedAt}`,
    '',
    'Email ini dikirim otomatis oleh sistem OpenJob.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
      <p>Halo <strong>${data.owner_name}</strong>,</p>
      <p>Ada lamaran baru untuk lowongan <strong>${data.job_title}</strong>.</p>
      <ul>
        <li>Email pelamar: ${data.applicant_email}</li>
        <li>Nama pelamar: ${data.applicant_name}</li>
        <li>Tanggal lamaran: ${submittedAt}</li>
      </ul>
      <p>Email ini dikirim otomatis oleh sistem OpenJob.</p>
    </div>
  `;

  return { subject, text, html };
};

const handleMessage = async ({ applicationId }) => {
  const data = await getApplicationNotificationData(applicationId);
  const emailContent = buildEmailContent(data);

  await sendMail({
    to: data.owner_email,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
  });

  console.log(`Notification email sent to ${data.owner_email} for application ${applicationId}`);
};

const startConsumer = async () => {
  try {
    getTransporter();
    await consumeApplicationNotifications(handleMessage);
    console.log('RabbitMQ consumer berjalan dan menunggu pesan lamaran baru.');
  } catch (error) {
    console.error('Failed to start application notification consumer:', error.message);
    process.exit(1);
  }
};

startConsumer();