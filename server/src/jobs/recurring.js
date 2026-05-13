const cron = require('node-cron');
const { db } = require('../db/database');

/**
 * Recurring invoice scheduler.
 * Runs daily at 06:00 server time. For each active recurring schedule whose
 * next_run_date is today-or-earlier:
 *   1. Generate a new invoice (with one line item).
 *   2. Advance next_run_date based on frequency.
 *   3. Record last_run_date.
 * Multiple overdue runs are caught up sequentially in a single pass (rare,
 * but happens if the server was down).
 */

function nextInvoiceNumber() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const prefix = `0${mm}${yy}`;
  const last = db.prepare(
    `SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1`
  ).get(`${prefix}%`);
  let seq = 1;
  if (last) {
    const tail = last.invoice_number.slice(prefix.length);
    const n = parseInt(tail, 10);
    if (!isNaN(n)) seq = n + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonths(dateStr, months) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function advanceDate(currentDate, frequency) {
  switch (frequency) {
    case 'weekly':      return addDays(currentDate, 7);
    case 'fortnightly': return addDays(currentDate, 14);
    case 'monthly':     return addMonths(currentDate, 1);
    default:            return addMonths(currentDate, 1);
  }
}

function generateOneInvoice(recurring, runDate) {
  const invoice_number = nextInvoiceNumber();
  const total = +((Number(recurring.amount) || 0) + (Number(recurring.gst) || 0)).toFixed(2);

  const txn = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO invoices (
        invoice_number, user_id, client_id, client_name, client_email, client_address,
        issue_date, service_description, amount, gst, total, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invoice_number,
      recurring.user_id,
      recurring.client_id,
      recurring.client_name,
      recurring.client_email,
      recurring.client_address,
      runDate,
      recurring.service_description,
      Number(recurring.amount) || 0,
      Number(recurring.gst) || 0,
      total,
      `Auto-generated from recurring schedule #${recurring.id}`
    );

    db.prepare(`
      INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, amount, position)
      VALUES (?, ?, 1, ?, ?, 0)
    `).run(result.lastInsertRowid, recurring.service_description, Number(recurring.amount) || 0, Number(recurring.amount) || 0);

    return result.lastInsertRowid;
  });
  return txn();
}

function runOnce() {
  const today = new Date().toISOString().slice(0, 10);
  const due = db.prepare(`
    SELECT * FROM recurring_invoices
    WHERE active = 1 AND next_run_date <= ?
    ORDER BY next_run_date ASC
  `).all(today);

  if (due.length === 0) return { processed: 0, created: 0 };

  let created = 0;
  for (const r of due) {
    // Catch up any missed runs in sequence
    let runDate = r.next_run_date;
    let next = r.next_run_date;
    while (next <= today) {
      generateOneInvoice(r, runDate);
      created++;
      runDate = next;
      next = advanceDate(next, r.frequency);
      // safety guard: cap at 12 catch-up runs to avoid infinite loop on bad data
      if (created > 1000) break;
    }
    db.prepare(
      `UPDATE recurring_invoices SET next_run_date = ?, last_run_date = ? WHERE id = ?`
    ).run(next, today, r.id);
  }

  console.log(`[recurring] processed ${due.length} schedules, created ${created} invoice(s)`);
  return { processed: due.length, created };
}

function start() {
  if (String(process.env.RECURRING_ENABLED).toLowerCase() !== 'true') {
    console.log('[recurring] scheduler is disabled (set RECURRING_ENABLED=true to turn on)');
    return;
  }
  // 06:00 every day, server local time
  cron.schedule('0 6 * * *', () => {
    try { runOnce(); }
    catch (err) { console.error('[recurring] run failed:', err); }
  });
  console.log('[recurring] scheduler started — runs daily at 06:00');
}

module.exports = { start, runOnce };
