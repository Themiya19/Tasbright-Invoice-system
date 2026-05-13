const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'invoice.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  abn TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  default_price REAL NOT NULL DEFAULT 0,
  gst_applicable INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  client_id INTEGER,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_address TEXT,
  issue_date TEXT NOT NULL,
  due_date TEXT,
  service_description TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  gst REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  payment_date TEXT NOT NULL,
  method TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_number TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  client_id INTEGER,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_address TEXT,
  issue_date TEXT NOT NULL,
  valid_until TEXT,
  notes TEXT,
  amount REAL NOT NULL DEFAULT 0,
  gst REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  converted_invoice_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (converted_invoice_id) REFERENCES invoices(id)
);

CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  vendor TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS recurring_invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  client_id INTEGER,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_address TEXT,
  service_description TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  gst REAL NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL,
  next_run_date TEXT NOT NULL,
  last_run_date TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`;

const INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(issue_date);
CREATE INDEX IF NOT EXISTS idx_invoice_items_inv ON invoice_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_quotes_user ON quotes(user_id);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);
CREATE INDEX IF NOT EXISTS idx_quote_items_q ON quote_items(quote_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_recurring_user ON recurring_invoices(user_id);
`;

/**
 * Idempotent migration to add columns that may be missing from an older DB.
 */
function migrate() {
  const safeAdd = (table, column, ddl) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!cols.find(c => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
      console.log(`Migration: added ${table}.${column}`);
    }
  };
  safeAdd('invoices', 'client_id', 'client_id INTEGER');
  safeAdd('invoices', 'due_date', 'due_date TEXT');
  safeAdd('payments', 'method', 'method TEXT');
}

async function initDb() {
  // Order matters: create tables first, migrate missing columns on old DBs,
  // then create indexes (some of which reference columns added by migration).
  db.exec(TABLES_SQL);
  migrate();
  db.exec(INDEXES_SQL);

  // Seed default admin user if none exists
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const email = process.env.ADMIN_EMAIL || 'admin@tasbright.com';
    const password = process.env.ADMIN_PASSWORD || 'tasbright123';
    const hash = await bcrypt.hash(password, 10);
    db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run('Tasbright Admin', email, hash);
    console.log(`Seeded default admin: ${email} / ${password}`);
  }

  // Seed cleaning-business default services if empty
  const svcCount = db.prepare('SELECT COUNT(*) AS c FROM services').get().c;
  if (svcCount === 0) {
    const insert = db.prepare(
      'INSERT INTO services (name, description, default_price, gst_applicable) VALUES (?, ?, ?, ?)'
    );
    const defaults = [
      ['End of Lease Cleaning', 'Complete bond clean for vacating tenants', 440.00, 0],
      ['Regular House Clean', 'Standard residential cleaning service', 180.00, 0],
      ['Deep Clean', 'Detailed top-to-bottom property clean', 360.00, 0],
      ['Carpet Cleaning', 'Steam clean of carpeted areas', 220.00, 0],
      ['Window Cleaning', 'Interior and exterior window cleaning', 150.00, 0],
      ['Office Cleaning', 'Commercial office cleaning service', 280.00, 0],
    ];
    const tx = db.transaction(items => items.forEach(i => insert.run(...i)));
    tx(defaults);
    console.log(`Seeded ${defaults.length} default services`);
  }

  // Seed initial settings
  const settingsCount = db.prepare('SELECT COUNT(*) AS c FROM settings').get().c;
  if (settingsCount === 0) {
    const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    ins.run('company_name', 'TASBRIGHT CLEANING SERVICES PTY LTD');
    ins.run('company_phone', '0450 207 285');
    ins.run('company_email', 'tasbrightcleaning@gmail.com');
    ins.run('company_abn', '87 646 031 478');
    ins.run('bank_name', 'TASBRIGHT CLEANING SERVICES');
    ins.run('bank_bsb', '017010');
    ins.run('bank_account', '151856586');
    ins.run('payment_note', 'Please mention the invoice number as the payment reference');
    console.log('Seeded default settings');
  }
}

module.exports = { db, initDb };
