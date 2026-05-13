require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { initDb } = require('./db/database');
const authRoutes = require('./routes/auth');
const invoiceRoutes = require('./routes/invoices');
const paymentRoutes = require('./routes/payments');
const clientRoutes = require('./routes/clients');
const serviceRoutes = require('./routes/services');
const quoteRoutes = require('./routes/quotes');
const expenseRoutes = require('./routes/expenses');
const recurringRoutes = require('./routes/recurring');
const reportRoutes = require('./routes/reports');
const settingsRoutes = require('./routes/settings');
const emailRoutes = require('./routes/email');
const recurringScheduler = require('./jobs/recurring');

const app = express();
const PORT = process.env.PORT || 5050;

// --- Production warnings ---
if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('FATAL: JWT_SECRET must be at least 32 characters in production');
    process.exit(1);
  }
  if (process.env.JWT_SECRET === 'change-this-to-a-long-random-string-at-least-32-chars') {
    console.error('FATAL: JWT_SECRET is still the example value. Generate a real one.');
    process.exit(1);
  }
}

// --- Middleware ---
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));   // 10mb to allow PDF base64 for email
app.use(morgan('dev'));

// --- Rate limiters ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,                   // 10 login attempts per 15min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again later' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 min
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);

// --- Health ---
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Tasbright Invoice API', time: new Date().toISOString() });
});

// --- Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/quotes', quoteRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/email', emailRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', path: req.originalUrl });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n  Tasbright Invoice API`);
      console.log(`  Running on http://localhost:${PORT}`);
      console.log(`  Health:    http://localhost:${PORT}/api/health\n`);
      recurringScheduler.start();
    });
  })
  .catch((err) => {
    console.error('Failed to initialise database:', err);
    process.exit(1);
  });
