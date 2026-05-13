const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

function nextQuoteNumber() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `Q${mm}${yy}`;
  const last = db.prepare(
    `SELECT quote_number FROM quotes WHERE quote_number LIKE ? ORDER BY id DESC LIMIT 1`
  ).get(`${prefix}%`);
  let seq = 1;
  if (last) {
    const tail = last.quote_number.slice(prefix.length);
    const n = parseInt(tail, 10);
    if (!isNaN(n)) seq = n + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

function loadItems(quoteId) {
  return db.prepare('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY position ASC, id ASC')
    .all(quoteId);
}

function replaceItems(quoteId, items = [], gst = 0) {
  const del = db.prepare('DELETE FROM quote_items WHERE quote_id = ?');
  const ins = db.prepare(`
    INSERT INTO quote_items (quote_id, description, quantity, unit_price, amount, position)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  let subtotal = 0;
  const tx = db.transaction(list => {
    del.run(quoteId);
    list.forEach((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const unit = Number(it.unit_price) || 0;
      const amt = +(qty * unit).toFixed(2);
      subtotal = +(subtotal + amt).toFixed(2);
      ins.run(quoteId, it.description || '', qty, unit, amt, it.position ?? idx);
    });
  });
  tx(items);
  const total = +(subtotal + (Number(gst) || 0)).toFixed(2);
  return { amount: subtotal, total };
}

router.get('/', (req, res) => {
  const { q, status } = req.query;
  let sql = 'SELECT * FROM quotes WHERE user_id = ?';
  const params = [req.user.id];
  if (q) {
    sql += ' AND (quote_number LIKE ? OR client_name LIKE ? OR client_email LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY datetime(created_at) DESC';
  const quotes = db.prepare(sql).all(...params).map(q => ({ ...q, items: loadItems(q.id) }));
  res.json({ quotes });
});

router.get('/:id', (req, res) => {
  const quote = db.prepare('SELECT * FROM quotes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!quote) return res.status(404).json({ error: 'Quote not found' });
  res.json({ quote: { ...quote, items: loadItems(quote.id) } });
});

router.post('/', (req, res) => {
  const {
    client_id, client_name, client_email, client_address,
    issue_date, valid_until, notes, gst, items, status,
  } = req.body || {};
  if (!client_name || !issue_date) {
    return res.status(400).json({ error: 'client_name and issue_date are required' });
  }
  const g = Number(gst) || 0;
  const quote_number = nextQuoteNumber();

  const result = db.prepare(`
    INSERT INTO quotes (
      quote_number, user_id, client_id, client_name, client_email, client_address,
      issue_date, valid_until, notes, amount, gst, total, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?)
  `).run(
    quote_number, req.user.id, client_id || null,
    client_name, client_email || null, client_address || null,
    issue_date, valid_until || null, notes || null, g,
    status || 'draft'
  );
  const quoteId = result.lastInsertRowid;
  let amount = 0, total = 0;
  if (Array.isArray(items) && items.length > 0) {
    const r = replaceItems(quoteId, items, g);
    amount = r.amount;
    total = r.total;
  }
  db.prepare('UPDATE quotes SET amount = ?, total = ? WHERE id = ?').run(amount, total, quoteId);
  const quote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(quoteId);
  res.status(201).json({ quote: { ...quote, items: loadItems(quoteId) } });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM quotes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Quote not found' });

  const {
    client_id, client_name, client_email, client_address,
    issue_date, valid_until, notes, gst, items, status,
  } = req.body || {};
  const g = gst !== undefined ? Number(gst) : existing.gst;
  let amount = existing.amount, total = existing.total;
  if (Array.isArray(items)) {
    const r = replaceItems(existing.id, items, g);
    amount = r.amount; total = r.total;
  }

  db.prepare(`
    UPDATE quotes SET
      client_id = ?, client_name = ?, client_email = ?, client_address = ?,
      issue_date = ?, valid_until = ?, notes = ?,
      amount = ?, gst = ?, total = ?, status = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    client_id !== undefined ? client_id : existing.client_id,
    client_name ?? existing.client_name,
    client_email ?? existing.client_email,
    client_address ?? existing.client_address,
    issue_date ?? existing.issue_date,
    valid_until ?? existing.valid_until,
    notes ?? existing.notes,
    amount, g, total,
    status ?? existing.status,
    existing.id
  );
  const updated = db.prepare('SELECT * FROM quotes WHERE id = ?').get(existing.id);
  res.json({ quote: { ...updated, items: loadItems(updated.id) } });
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM quotes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Quote not found' });
  db.prepare('DELETE FROM quotes WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

// POST /api/quotes/:id/convert - create invoice from quote
router.post('/:id/convert', (req, res) => {
  const quote = db.prepare('SELECT * FROM quotes WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!quote) return res.status(404).json({ error: 'Quote not found' });
  if (quote.converted_invoice_id) {
    return res.status(400).json({ error: 'Quote already converted' });
  }

  const items = loadItems(quote.id);

  // Generate next invoice number
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `0${mm}${yy}`;
  const last = db.prepare(`SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefix}%`);
  let seq = 1;
  if (last) {
    const tail = last.invoice_number.slice(prefix.length);
    const n = parseInt(tail, 10);
    if (!isNaN(n)) seq = n + 1;
  }
  const invoice_number = `${prefix}${String(seq).padStart(3, '0')}`;
  const today = new Date().toISOString().slice(0, 10);

  const firstDesc = items[0]?.description || '';

  const invResult = db.prepare(`
    INSERT INTO invoices (
      invoice_number, user_id, client_id, client_name, client_email, client_address,
      issue_date, service_description, amount, gst, total, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    invoice_number, req.user.id, quote.client_id,
    quote.client_name, quote.client_email, quote.client_address,
    today, firstDesc, quote.amount, quote.gst, quote.total, quote.notes
  );

  const invoiceId = invResult.lastInsertRowid;
  const insItem = db.prepare(`
    INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, amount, position)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  items.forEach((it, idx) => insItem.run(invoiceId, it.description, it.quantity, it.unit_price, it.amount, idx));

  db.prepare(`UPDATE quotes SET status = 'converted', converted_invoice_id = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(invoiceId, quote.id);

  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  res.json({ invoice });
});

module.exports = router;
