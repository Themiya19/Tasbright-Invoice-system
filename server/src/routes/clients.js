const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

// GET /api/clients - list with optional search
router.get('/', (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM clients';
  const params = [];
  if (q) {
    sql += ' WHERE name LIKE ? OR email LIKE ? OR phone LIKE ?';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY name ASC';
  const clients = db.prepare(sql).all(...params);

  // Attach invoice counts/totals for each client
  const enriched = clients.map(c => {
    const stats = db.prepare(`
      SELECT COUNT(*) AS invoice_count,
             COALESCE(SUM(total), 0) AS total_billed
      FROM invoices WHERE client_id = ?
    `).get(c.id);
    return { ...c, ...stats };
  });

  res.json({ clients: enriched });
});

// GET /api/clients/:id
router.get('/:id', (req, res) => {
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  if (!client) return res.status(404).json({ error: 'Client not found' });

  const invoices = db.prepare('SELECT * FROM invoices WHERE client_id = ? ORDER BY datetime(created_at) DESC')
    .all(client.id);

  res.json({ client, invoices });
});

// POST /api/clients
router.post('/', (req, res) => {
  const { name, email, phone, address, abn, notes } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name is required' });

  const result = db.prepare(`
    INSERT INTO clients (name, email, phone, address, abn, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, email || null, phone || null, address || null, abn || null, notes || null);

  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ client });
});

// PUT /api/clients/:id
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Client not found' });

  const { name, email, phone, address, abn, notes } = req.body || {};
  db.prepare(`
    UPDATE clients
       SET name = ?, email = ?, phone = ?, address = ?, abn = ?, notes = ?,
           updated_at = datetime('now')
     WHERE id = ?
  `).run(
    name ?? existing.name,
    email ?? existing.email,
    phone ?? existing.phone,
    address ?? existing.address,
    abn ?? existing.abn,
    notes ?? existing.notes,
    existing.id
  );

  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(existing.id);
  res.json({ client });
});

// DELETE /api/clients/:id
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM clients WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Client not found' });

  // Detach client_id from invoices/quotes rather than blocking the delete
  db.prepare('UPDATE invoices SET client_id = NULL WHERE client_id = ?').run(existing.id);
  db.prepare('UPDATE quotes SET client_id = NULL WHERE client_id = ?').run(existing.id);
  db.prepare('DELETE FROM clients WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

module.exports = router;
