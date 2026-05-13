const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

function nextInvoiceNumber() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `0${mm}${yy}`;

  const last = db.prepare(
    `SELECT invoice_number FROM invoices
     WHERE invoice_number LIKE ?
     ORDER BY id DESC LIMIT 1`
  ).get(`${prefix}%`);

  let seq = 1;
  if (last) {
    const tail = last.invoice_number.slice(prefix.length);
    const n = parseInt(tail, 10);
    if (!isNaN(n)) seq = n + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

function loadItems(invoiceId) {
  return db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY position ASC, id ASC')
    .all(invoiceId);
}

function withPaymentSummary(invoice) {
  if (!invoice) return invoice;
  const row = db.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE invoice_id = ?'
  ).get(invoice.id);
  const amountPaid = Number(row.paid) || 0;
  const balance = Math.max(0, invoice.total - amountPaid);
  let status = 'unpaid';
  if (amountPaid >= invoice.total && invoice.total > 0) status = 'paid';
  else if (amountPaid > 0) status = 'partial';
  return {
    ...invoice,
    amount_paid: amountPaid,
    balance,
    status,
    items: loadItems(invoice.id),
  };
}

/**
 * Replace all items for an invoice within a transaction.
 * Returns { amount, total } recomputed from items.
 */
function replaceItems(invoiceId, items = [], gst = 0) {
  const del = db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?');
  const ins = db.prepare(`
    INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, amount, position)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  let subtotal = 0;
  const tx = db.transaction((list) => {
    del.run(invoiceId);
    list.forEach((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const unit = Number(it.unit_price) || 0;
      const amt = +(qty * unit).toFixed(2);
      subtotal = +(subtotal + amt).toFixed(2);
      ins.run(invoiceId, it.description || '', qty, unit, amt, it.position ?? idx);
    });
  });
  tx(items);
  const total = +(subtotal + (Number(gst) || 0)).toFixed(2);
  return { amount: subtotal, total };
}

// GET /api/invoices
router.get('/', (req, res) => {
  const { q, status, from, to, min_amount, max_amount, client_id } = req.query;

  let sql = 'SELECT * FROM invoices WHERE user_id = ?';
  const params = [req.user.id];

  if (q) {
    sql += ' AND (invoice_number LIKE ? OR client_name LIKE ? OR client_email LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (client_id) { sql += ' AND client_id = ?'; params.push(Number(client_id)); }
  if (from) { sql += ' AND issue_date >= ?'; params.push(from); }
  if (to)   { sql += ' AND issue_date <= ?'; params.push(to); }
  if (min_amount) { sql += ' AND total >= ?'; params.push(Number(min_amount)); }
  if (max_amount) { sql += ' AND total <= ?'; params.push(Number(max_amount)); }

  sql += ' ORDER BY datetime(created_at) DESC';

  let rows = db.prepare(sql).all(...params).map(withPaymentSummary);
  if (status) rows = rows.filter(r => r.status === status);

  res.json({ invoices: rows });
});

// GET /api/invoices/:id
router.get('/:id', (req, res) => {
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  const payments = db.prepare(
    'SELECT * FROM payments WHERE invoice_id = ? ORDER BY datetime(payment_date) ASC'
  ).all(invoice.id);

  res.json({ invoice: withPaymentSummary(invoice), payments });
});

// POST /api/invoices
router.post('/', (req, res) => {
  const {
    client_id, client_name, client_email, client_address,
    issue_date, due_date, service_description,
    amount, gst, notes, items,
  } = req.body || {};

  if (!client_name || !issue_date) {
    return res.status(400).json({ error: 'client_name and issue_date are required' });
  }

  const g = Number(gst) || 0;
  const invoice_number = nextInvoiceNumber();

  // Backwards compat: if no items, build one from amount + service_description
  let initialAmount = Number(amount) || 0;
  let initialTotal = +(initialAmount + g).toFixed(2);
  let initialDesc = service_description || '';

  const result = db.prepare(`
    INSERT INTO invoices (
      invoice_number, user_id, client_id, client_name, client_email, client_address,
      issue_date, due_date, service_description, amount, gst, total, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    invoice_number, req.user.id, client_id || null,
    client_name, client_email || null, client_address || null,
    issue_date, due_date || null,
    initialDesc, initialAmount, g, initialTotal, notes || null
  );
  const invoiceId = result.lastInsertRowid;

  if (Array.isArray(items) && items.length > 0) {
    const { amount: subtotal, total } = replaceItems(invoiceId, items, g);
    // store first item's description as fallback for legacy preview
    const firstDesc = items[0]?.description || initialDesc;
    db.prepare(`
      UPDATE invoices SET amount = ?, total = ?, service_description = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(subtotal, total, firstDesc, invoiceId);
  }

  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  res.status(201).json({ invoice: withPaymentSummary(invoice) });
});

// PUT /api/invoices/:id
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Invoice not found' });

  const {
    client_id, client_name, client_email, client_address,
    issue_date, due_date, service_description,
    amount, gst, notes, items,
  } = req.body || {};

  const g = gst !== undefined ? Number(gst) : existing.gst;
  let amt = amount !== undefined ? Number(amount) : existing.amount;
  let total = +(amt + g).toFixed(2);
  let desc = service_description ?? existing.service_description;

  if (Array.isArray(items)) {
    const recomputed = replaceItems(existing.id, items, g);
    amt = recomputed.amount;
    total = recomputed.total;
    desc = items[0]?.description || desc;
  }

  db.prepare(`
    UPDATE invoices SET
      client_id = ?, client_name = ?, client_email = ?, client_address = ?,
      issue_date = ?, due_date = ?, service_description = ?,
      amount = ?, gst = ?, total = ?, notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    client_id !== undefined ? client_id : existing.client_id,
    client_name ?? existing.client_name,
    client_email ?? existing.client_email,
    client_address ?? existing.client_address,
    issue_date ?? existing.issue_date,
    due_date ?? existing.due_date,
    desc, amt, g, total,
    notes ?? existing.notes,
    existing.id
  );

  const updated = db.prepare('SELECT * FROM invoices WHERE id = ?').get(existing.id);
  res.json({ invoice: withPaymentSummary(updated) });
});

// DELETE /api/invoices/:id
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Invoice not found' });
  db.prepare('DELETE FROM invoices WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

module.exports = router;
