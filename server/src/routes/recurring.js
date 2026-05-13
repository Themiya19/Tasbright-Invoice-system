const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

// NOTE: this is CRUD only. The actual scheduler (e.g. node-cron) that generates
// invoices when next_run_date arrives is intentionally left as part of the
// remaining 30% of the project for future work.

router.get('/', (req, res) => {
  const recurring = db.prepare(`
    SELECT * FROM recurring_invoices WHERE user_id = ? ORDER BY next_run_date ASC
  `).all(req.user.id);
  res.json({ recurring });
});

router.get('/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM recurring_invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!r) return res.status(404).json({ error: 'Recurring invoice not found' });
  res.json({ recurring: r });
});

router.post('/', (req, res) => {
  const {
    client_id, client_name, client_email, client_address,
    service_description, amount, gst, frequency, next_run_date,
  } = req.body || {};
  if (!client_name || !service_description || !frequency || !next_run_date) {
    return res.status(400).json({ error: 'client_name, service_description, frequency and next_run_date are required' });
  }
  if (!['weekly', 'fortnightly', 'monthly'].includes(frequency)) {
    return res.status(400).json({ error: 'frequency must be weekly, fortnightly or monthly' });
  }
  const result = db.prepare(`
    INSERT INTO recurring_invoices (
      user_id, client_id, client_name, client_email, client_address,
      service_description, amount, gst, frequency, next_run_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id, client_id || null, client_name,
    client_email || null, client_address || null,
    service_description, Number(amount) || 0, Number(gst) || 0,
    frequency, next_run_date
  );
  res.status(201).json({
    recurring: db.prepare('SELECT * FROM recurring_invoices WHERE id = ?').get(result.lastInsertRowid),
  });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM recurring_invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Recurring invoice not found' });

  const {
    client_id, client_name, client_email, client_address,
    service_description, amount, gst, frequency, next_run_date, active,
  } = req.body || {};

  db.prepare(`
    UPDATE recurring_invoices SET
      client_id = ?, client_name = ?, client_email = ?, client_address = ?,
      service_description = ?, amount = ?, gst = ?,
      frequency = ?, next_run_date = ?, active = ?
    WHERE id = ?
  `).run(
    client_id !== undefined ? client_id : existing.client_id,
    client_name ?? existing.client_name,
    client_email ?? existing.client_email,
    client_address ?? existing.client_address,
    service_description ?? existing.service_description,
    amount !== undefined ? Number(amount) : existing.amount,
    gst !== undefined ? Number(gst) : existing.gst,
    frequency ?? existing.frequency,
    next_run_date ?? existing.next_run_date,
    active !== undefined ? (active ? 1 : 0) : existing.active,
    existing.id
  );

  res.json({ recurring: db.prepare('SELECT * FROM recurring_invoices WHERE id = ?').get(existing.id) });
});

// POST /api/recurring/:id/run-now - manually trigger this schedule once
router.post('/:id/run-now', (req, res) => {
  const r = db.prepare('SELECT * FROM recurring_invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!r) return res.status(404).json({ error: 'Recurring invoice not found' });

  const today = new Date().toISOString().slice(0, 10);
  const { runOnce } = require('../jobs/recurring');
  // run once over all due, but only this one is forced - simpler approach:
  // bump next_run_date to today first, then run.
  db.prepare('UPDATE recurring_invoices SET next_run_date = ? WHERE id = ?').run(today, r.id);
  const result = runOnce();
  res.json({ ok: true, result });
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM recurring_invoices WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Recurring invoice not found' });
  db.prepare('DELETE FROM recurring_invoices WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

module.exports = router;
