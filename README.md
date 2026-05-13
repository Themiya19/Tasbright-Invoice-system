# Tasbright Invoice Management System

A full-stack invoice and small-business management system for **Tasbright Cleaning Services Pty Ltd**. Tracks invoices, quotes, clients, services, expenses, recurring jobs, and produces analytics — with a pixel-matched PDF invoice template based on the original Tasbright design.

---

## Tech Stack

**Frontend:** React 18 · Vite · React Router v6 · Tailwind CSS · Axios · recharts · jsPDF + html2canvas · lucide-react · react-hot-toast

**Backend:** Node.js · Express · SQLite (better-sqlite3) · JWT auth · bcryptjs

---

## Features (~70% scope)

### Core
- Secure JWT login with auto-seeded admin
- Protected app shell with sidebar navigation (Main / Sales / Data / Account)
- Toast notifications, loading & empty states throughout

### Invoices
- Auto-generated invoice numbers (`MMYY + sequence`)
- **Multi-line items** — add as many lines as needed, with qty × unit price
- Pick from saved Clients (auto-fills name, email, address)
- Pick from Services catalog to insert priced line items in one click
- GST handling, due dates, notes
- Pixel-matched **Tasbright invoice template** (teal corner gradients, totals box, bank footer, logo)
- **PDF download** via jsPDF + html2canvas
- Print support with `@media print` styles
- Search by invoice number / client / email; filter by status, date range, amount

### Payments
- Record partial or full payments per invoice
- Status (`paid` / `partial` / `unpaid`) auto-derived from payments
- Per-invoice payment history

### Clients
- Full CRUD with invoice count + lifetime billed per client
- Search by name / email / phone
- Soft-delete: client deletion unlinks invoices but doesn't destroy invoice history

### Services Catalog
- Reusable services (End of Lease, Regular Clean, Carpet, Office, etc.) with default prices
- Seeded with 6 cleaning-business defaults on first boot
- One-click "add to invoice" from forms

### Quotes / Estimates
- Auto-generated quote numbers (`Q + MMYY + sequence`)
- Same multi-line, client-picker, services-picker workflow as invoices
- Status: draft / sent / accepted / declined / converted
- **One-click convert to invoice** — copies all line items and links back

### Expenses
- Categorised expense tracking (Supplies, Equipment, Vehicle, Fuel, Insurance, Marketing, etc.)
- Vendor, date, notes
- Search and category filter
- Powers the profit/loss calculation

### Recurring Invoices
- CRUD for weekly/fortnightly/monthly recurring clients
- Stores next-run-date and active flag
- **Note:** scheduler that auto-generates invoices is part of the remaining 30% (see roadmap)

### Reports & Analytics
- Summary cards: billed, received, expenses, **net profit**
- 12-month bar chart of billed / received / expenses
- Pie chart of invoice status breakdown
- Horizontal bar chart of expenses by category
- Top-10 clients by revenue

### Dashboard
- Stat cards (invoices, billed, paid, outstanding)
- Monthly performance mini-chart
- Full invoice table with all filters
- Quick actions (preview, download, edit, record payment, delete)

### Settings
- Edit company info (name, ABN, phone, email)
- Edit bank/payment details (account name, BSB, account no, payment note)
- Change account password

---

## Project Structure

```
tasbright-invoice-system/
├── client/                            React frontend (Vite + Tailwind)
│   ├── src/
│   │   ├── api/                       axios client + typed endpoint modules
│   │   ├── components/
│   │   │   ├── client/                ClientFormModal
│   │   │   ├── invoice/               InvoiceTemplate, RecordPaymentModal
│   │   │   └── layout/                AppLayout, ProtectedRoute
│   │   ├── context/                   AuthContext (JWT in localStorage)
│   │   ├── pages/                     Login, Dashboard, InvoiceForm, InvoicePreview,
│   │   │                              Clients, Services, Quotes, QuoteForm,
│   │   │                              Expenses, Recurring, Reports, Settings
│   │   ├── utils/                     format, companyInfo, pdfGenerator
│   │   └── App.jsx
│   └── package.json
└── server/                            Express + SQLite backend
    ├── src/
    │   ├── db/                        schema, migrations, seeds
    │   ├── middleware/                JWT auth middleware
    │   ├── routes/                    auth, invoices, payments, clients,
    │   │                              services, quotes, expenses, recurring,
    │   │                              reports, settings
    │   └── server.js
    └── package.json
```

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- That's it — SQLite is bundled

### Install

```bash
# In two terminals
cd server && npm install && cp .env.example .env
cd client && npm install
```

### Run

```bash
# Terminal 1 - backend
cd server && npm run dev      # http://localhost:5050

# Terminal 2 - frontend
cd client && npm run dev      # http://localhost:5173
```

### Default Login
- Email: `admin@tasbright.com`
- Password: `tasbright123`

Change these in `server/.env` before deploying.

---

## API Reference

All endpoints (except `/api/auth/login`) require `Authorization: Bearer <token>`.

| Group     | Endpoints |
|-----------|-----------|
| Auth      | `POST /auth/login` · `GET /auth/me` · `POST /auth/register` |
| Invoices  | `GET /invoices` · `GET /invoices/:id` · `POST /invoices` · `PUT /invoices/:id` · `DELETE /invoices/:id` |
| Payments  | `POST /payments` · `GET /payments/invoice/:id` · `DELETE /payments/:id` |
| Clients   | `GET /clients` · `GET /clients/:id` · `POST /clients` · `PUT /clients/:id` · `DELETE /clients/:id` |
| Services  | `GET /services` · `POST /services` · `PUT /services/:id` · `DELETE /services/:id` |
| Quotes    | `GET /quotes` · `GET /quotes/:id` · `POST /quotes` · `PUT /quotes/:id` · `DELETE /quotes/:id` · `POST /quotes/:id/convert` |
| Expenses  | `GET /expenses` · `POST /expenses` · `PUT /expenses/:id` · `DELETE /expenses/:id` · `GET /expenses/categories/all` |
| Recurring | `GET /recurring` · `GET /recurring/:id` · `POST /recurring` · `PUT /recurring/:id` · `DELETE /recurring/:id` |
| Reports   | `GET /reports/summary` · `GET /reports/monthly` · `GET /reports/status-breakdown` · `GET /reports/top-clients` · `GET /reports/expense-breakdown` |
| Settings  | `GET /settings` · `PUT /settings` · `POST /settings/change-password` |

---

## Database Schema (SQLite)

```
users              (id, name, email, password_hash, created_at)
clients            (id, name, email, phone, address, abn, notes, ...)
services           (id, name, description, default_price, gst_applicable, active)
invoices           (id, invoice_number, user_id, client_id, client_name/email/address,
                    issue_date, due_date, service_description, amount, gst, total, notes)
invoice_items      (id, invoice_id, description, quantity, unit_price, amount, position)
payments           (id, invoice_id, amount, payment_date, method, note)
quotes             (id, quote_number, user_id, client_id, ..., status, converted_invoice_id)
quote_items        (id, quote_id, description, quantity, unit_price, amount, position)
expenses           (id, user_id, category, description, amount, expense_date, vendor, notes)
recurring_invoices (id, user_id, client_id, ..., frequency, next_run_date, active)
settings           (key, value)
```

Idempotent migrations live in `server/src/db/database.js` — old databases get new columns added automatically on boot.

---

## The Remaining 30%

Things intentionally left for future work:

1. **Recurring invoice scheduler** — a daily cron job that loops `recurring_invoices` and creates new invoices when `next_run_date <= today`, then advances `next_run_date`. Suggested package: `node-cron`. Stub the run in `server/src/jobs/recurring.js`.
2. **Email invoices** — send the rendered PDF to the client via SMTP. Suggested: `nodemailer` + a small `EmailModal` on the preview page.
3. **File attachments** — let users attach receipts/photos to invoices and expenses. Needs a multipart upload endpoint and a `multer` configuration.
4. **Multi-user roles** — currently single business account. Could split into `admin / staff` with row-level filtering.
5. **Dark mode + mobile polish** — Tailwind `dark:` variants and a collapsible mobile sidebar.
6. **Tax / BAS quarterly report** — Australian quarterly business activity statement export.
7. **Tests** — Vitest for the frontend, Supertest for the API.
8. **Production deployment** — Dockerfile, PostgreSQL migration, hosted on Render/Railway/Fly.io.

---

## Customisation

**Company defaults** — edit `client/src/utils/companyInfo.js` (the invoice template reads this).
**Brand colours** — `client/tailwind.config.js` (`theme.extend.colors.brand`).
**Invoice template design** — `client/src/components/invoice/InvoiceTemplate.jsx`. The same component drives screen preview, print, and PDF.

---

## License
Private project for Tasbright Cleaning Services Pty Ltd.
# Tasbright-Invoice-system
