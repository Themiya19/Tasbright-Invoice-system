const express = require('express');
const { db } = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

// GET /api/reports/summary - overall stats
router.get('/summary', (req, res) => {
  const userId = req.user.id;

  const invoiceTotals = db.prepare(`
    SELECT COUNT(*) AS count,
           COALESCE(SUM(total), 0) AS billed
    FROM invoices WHERE user_id = ?
  `).get(userId);

  const paidRow = db.prepare(`
    SELECT COALESCE(SUM(p.amount), 0) AS paid
    FROM payments p JOIN invoices i ON i.id = p.invoice_id
    WHERE i.user_id = ?
  `).get(userId);

  const expenseTotal = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS expenses FROM expenses WHERE user_id = ?
  `).get(userId);

  const clientCount = db.prepare('SELECT COUNT(*) AS c FROM clients').get();
  const quoteCount = db.prepare('SELECT COUNT(*) AS c FROM quotes WHERE user_id = ?').get(userId);

  const totalPaid = Number(paidRow.paid) || 0;
  const totalBilled = Number(invoiceTotals.billed) || 0;
  const totalExpenses = Number(expenseTotal.expenses) || 0;
  res.json({
    invoices: invoiceTotals.count,
    clients: clientCount.c,
    quotes: quoteCount.c,
    totalBilled,
    totalPaid,
    outstanding: Math.max(0, totalBilled - totalPaid),
    totalExpenses,
    netProfit: totalPaid - totalExpenses,
  });
});

// GET /api/reports/monthly - last 12 months of revenue + expenses
router.get('/monthly', (req, res) => {
  const userId = req.user.id;
  const now = new Date();
  const months = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = d.toISOString().slice(0, 10);
    const endDate = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const end = endDate.toISOString().slice(0, 10);
    const label = d.toLocaleString('en-AU', { month: 'short', year: '2-digit' });

    const billed = db.prepare(
      'SELECT COALESCE(SUM(total), 0) AS v FROM invoices WHERE user_id = ? AND issue_date >= ? AND issue_date <= ?'
    ).get(userId, start, end).v;

    const paid = db.prepare(`
      SELECT COALESCE(SUM(p.amount), 0) AS v
      FROM payments p JOIN invoices i ON i.id = p.invoice_id
      WHERE i.user_id = ? AND p.payment_date >= ? AND p.payment_date <= ?
    `).get(userId, start, end).v;

    const expenses = db.prepare(
      'SELECT COALESCE(SUM(amount), 0) AS v FROM expenses WHERE user_id = ? AND expense_date >= ? AND expense_date <= ?'
    ).get(userId, start, end).v;

    months.push({ label, month: start.slice(0, 7), billed, paid, expenses });
  }

  res.json({ months });
});

// GET /api/reports/status-breakdown - pie chart of invoice statuses
router.get('/status-breakdown', (req, res) => {
  const userId = req.user.id;
  const invoices = db.prepare('SELECT id, total FROM invoices WHERE user_id = ?').all(userId);

  let paid = 0, partial = 0, unpaid = 0;
  invoices.forEach(inv => {
    const row = db.prepare('SELECT COALESCE(SUM(amount), 0) AS p FROM payments WHERE invoice_id = ?').get(inv.id);
    const p = Number(row.p) || 0;
    if (p >= inv.total && inv.total > 0) paid++;
    else if (p > 0) partial++;
    else unpaid++;
  });

  res.json({
    breakdown: [
      { name: 'Paid',          value: paid,    color: '#16a34a' },
      { name: 'Partially Paid', value: partial, color: '#d97706' },
      { name: 'Unpaid',        value: unpaid,   color: '#dc2626' },
    ],
  });
});

// GET /api/reports/top-clients
router.get('/top-clients', (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT client_name,
           COUNT(*)  AS invoice_count,
           COALESCE(SUM(total), 0) AS total_billed
    FROM invoices
    WHERE user_id = ?
    GROUP BY client_name
    ORDER BY total_billed DESC
    LIMIT 10
  `).all(userId);
  res.json({ clients: rows });
});

// GET /api/reports/expense-breakdown - by category
router.get('/expense-breakdown', (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT category, COALESCE(SUM(amount), 0) AS total
    FROM expenses WHERE user_id = ?
    GROUP BY category
    ORDER BY total DESC
  `).all(userId);
  res.json({ categories: rows });
});

module.exports = router;
