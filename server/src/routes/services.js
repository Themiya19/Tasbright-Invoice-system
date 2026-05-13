const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

router.get('/', (req, res) => {
  const services = db.prepare('SELECT * FROM services WHERE active = 1 ORDER BY name ASC').all();
  res.json({ services });
});

router.post('/', (req, res) => {
  const { name, description, default_price, gst_applicable } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name is required' });

  const result = db.prepare(`
    INSERT INTO services (name, description, default_price, gst_applicable)
    VALUES (?, ?, ?, ?)
  `).run(name, description || null, Number(default_price) || 0, gst_applicable ? 1 : 0);

  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ service });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Service not found' });

  const { name, description, default_price, gst_applicable, active } = req.body || {};
  db.prepare(`
    UPDATE services
       SET name = ?, description = ?, default_price = ?, gst_applicable = ?, active = ?
     WHERE id = ?
  `).run(
    name ?? existing.name,
    description ?? existing.description,
    default_price !== undefined ? Number(default_price) : existing.default_price,
    gst_applicable !== undefined ? (gst_applicable ? 1 : 0) : existing.gst_applicable,
    active !== undefined ? (active ? 1 : 0) : existing.active,
    existing.id
  );

  res.json({ service: db.prepare('SELECT * FROM services WHERE id = ?').get(existing.id) });
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM services WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Service not found' });
  db.prepare('DELETE FROM services WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

module.exports = router;
