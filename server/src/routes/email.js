const express = require('express');
const nodemailer = require('nodemailer');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST) return null;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    } : undefined,
  });
  return transporter;
}

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return (row && row.value) || fallback;
}

// POST /api/email/invoice
// body: { invoice_id, to, subject?, body?, pdf_base64 }
router.post('/invoice', async (req, res) => {
  const { invoice_id, to, subject, body, pdf_base64 } = req.body || {};
  if (!invoice_id || !to || !pdf_base64) {
    return res.status(400).json({ error: 'invoice_id, to and pdf_base64 are required' });
  }

  const t = getTransporter();
  if (!t) {
    return res.status(503).json({
      error: 'Email not configured. Set SMTP_HOST and related env vars in server/.env',
    });
  }

  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?')
    .get(invoice_id, req.user.id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  const companyName = getSetting('company_name', 'Tasbright Cleaning Services');
  const fromName = process.env.EMAIL_FROM_NAME || companyName;
  const fromAddr = process.env.EMAIL_FROM || process.env.SMTP_USER;

  const pdfBuffer = Buffer.from(pdf_base64.replace(/^data:.*;base64,/, ''), 'base64');

  try {
    const info = await t.sendMail({
      from: `"${fromName}" <${fromAddr}>`,
      to,
      subject: subject || `Invoice ${invoice.invoice_number} from ${companyName}`,
      text: body || defaultBody(invoice, companyName),
      attachments: [{
        filename: `Invoice-${invoice.invoice_number}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      }],
    });

    res.json({ ok: true, messageId: info.messageId });
  } catch (err) {
    console.error('Email send failed:', err);
    res.status(500).json({ error: err.message || 'Failed to send email' });
  }
});

function defaultBody(invoice, companyName) {
  return [
    `Hi ${invoice.client_name},`,
    '',
    `Please find attached invoice ${invoice.invoice_number} for $${(invoice.total || 0).toFixed(2)}.`,
    '',
    'Payment details are on the invoice. Let us know if you have any questions.',
    '',
    'Thank you,',
    companyName,
  ].join('\n');
}

// GET /api/email/test - verify SMTP credentials work
router.get('/test', async (req, res) => {
  const t = getTransporter();
  if (!t) return res.status(503).json({ ok: false, error: 'SMTP not configured' });
  try {
    await t.verify();
    res.json({ ok: true, message: 'SMTP credentials valid' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
