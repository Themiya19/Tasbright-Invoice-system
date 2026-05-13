const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

// POST /api/payments  - record a payment against an invoice
router.post('/', (req, res) => {
  const { invoice_id, amount, payment_date, note } = req.body || {};
  if (!invoice_id || !amount || !payment_date) {
    return res.status(400).json({ error: 'invoice_id, amount and payment_date are required' });
  }

  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?')
    .get(invoice_id, req.user.id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  const amt = Number(amount);
  if (isNaN(amt) || amt <= 0) {
    return res.status(400).json({ error: 'amount must be a positive number' });
  }

  const result = db.prepare(
    'INSERT INTO payments (invoice_id, amount, payment_date, note) VALUES (?, ?, ?, ?)'
  ).run(invoice.id, amt, payment_date, note || null);

  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ payment });
});

// GET /api/payments/invoice/:invoiceId
router.get('/invoice/:invoiceId', (req, res) => {
  const invoice = db.prepare('SELECT id FROM invoices WHERE id = ? AND user_id = ?')
    .get(req.params.invoiceId, req.user.id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  const payments = db.prepare(
    'SELECT * FROM payments WHERE invoice_id = ? ORDER BY datetime(payment_date) ASC'
  ).all(invoice.id);

  res.json({ payments });
});

// DELETE /api/payments/:id
router.delete('/:id', (req, res) => {
  const payment = db.prepare(`
    SELECT p.* FROM payments p
    JOIN invoices i ON i.id = p.invoice_id
    WHERE p.id = ? AND i.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });

  db.prepare('DELETE FROM payments WHERE id = ?').run(payment.id);
  res.json({ ok: true });
});

module.exports = router;
