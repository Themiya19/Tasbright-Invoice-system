const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

// GET /api/expenses
router.get('/', (req, res) => {
  const { q, category, from, to } = req.query;
  let sql = 'SELECT * FROM expenses WHERE user_id = ?';
  const params = [req.user.id];
  if (q) {
    sql += ' AND (description LIKE ? OR vendor LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like);
  }
  if (category) { sql += ' AND category = ?'; params.push(category); }
  if (from) { sql += ' AND expense_date >= ?'; params.push(from); }
  if (to)   { sql += ' AND expense_date <= ?'; params.push(to); }
  sql += ' ORDER BY expense_date DESC, id DESC';

  const expenses = db.prepare(sql).all(...params);
  const totals = db.prepare(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE user_id = ?'
  ).get(req.user.id);
  res.json({ expenses, totals });
});

router.post('/', (req, res) => {
  const { category, description, amount, expense_date, vendor, notes } = req.body || {};
  if (!category || !description || amount === undefined || !expense_date) {
    return res.status(400).json({ error: 'category, description, amount and expense_date are required' });
  }
  const result = db.prepare(`
    INSERT INTO expenses (user_id, category, description, amount, expense_date, vendor, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, category, description, Number(amount), expense_date, vendor || null, notes || null);

  res.status(201).json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(result.lastInsertRowid) });
});

router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Expense not found' });

  const { category, description, amount, expense_date, vendor, notes } = req.body || {};
  db.prepare(`
    UPDATE expenses
       SET category = ?, description = ?, amount = ?, expense_date = ?, vendor = ?, notes = ?
     WHERE id = ?
  `).run(
    category ?? existing.category,
    description ?? existing.description,
    amount !== undefined ? Number(amount) : existing.amount,
    expense_date ?? existing.expense_date,
    vendor ?? existing.vendor,
    notes ?? existing.notes,
    existing.id
  );
  res.json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(existing.id) });
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT id FROM expenses WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Expense not found' });
  db.prepare('DELETE FROM expenses WHERE id = ?').run(existing.id);
  res.json({ ok: true });
});

router.get('/categories/all', (req, res) => {
  res.json({
    categories: ['Supplies', 'Equipment', 'Vehicle', 'Fuel', 'Insurance', 'Marketing',
                 'Wages', 'Subcontractor', 'Phone', 'Software', 'Office', 'Other'],
  });
});

module.exports = router;
