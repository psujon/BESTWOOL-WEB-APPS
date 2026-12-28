const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '5mb' }));

// Smart API Request Logger: verbose in dev, errors & slow requests (>=1000ms) only in production
const IS_PROD = process.env.NODE_ENV === 'production';
app.use('/api', (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const isError = res.statusCode >= 400;
    const isSlow = durationMs >= 1000;
    if (!IS_PROD || isError || isSlow) {
      const safeUrl = req.originalUrl.replace(/([?&]token=)[^&]+/i, '$1***');
      const tag = isError ? 'ERROR' : isSlow ? 'SLOW' : 'API';
      console.log(`[${new Date().toISOString()}] [${tag}] ${req.method} ${safeUrl} ${res.statusCode} (${durationMs}ms)`);
    }
  });
  next();
});

// --- Cache Prevention Middleware for API ---
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// --- Mount Modular Router Modules ---
app.use('/api/auth', require('./routes/auth'));
app.use('/api/buyers', require('./routes/buyers'));
app.use('/api/styles', require('./routes/styles'));
app.use('/api/processes', require('./routes/processes'));
app.use('/api/piece-rates', require('./routes/pieceRates'));
app.use('/api/rate-increments', require('./routes/rateIncrement'));
app.use('/api/buyer-orders', require('./routes/buyerOrders'));
app.use('/api/yarn-challans', require('./routes/yarnChallans'));
app.use('/api/production', require('./routes/production'));
app.use('/api/users', require('./routes/users'));
app.use('/api/backup', require('./routes/backups'));
app.use('/api/sections', require('./routes/sections'));
app.use('/api/departments', require('./routes/departments'));
app.use('/api/blocks', require('./routes/blocks'));
app.use('/api/colors', require('./routes/colors'));
app.use('/api/company', require('./routes/company'));
app.use('/api/units', require('./routes/units'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/approvals', require('./routes/approvals'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/salary', require('./routes/salary'));



// --- Frontend Static Servicing in Production ---
const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath, {
  maxAge: '1y',
  immutable: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

// Fallback to React SPA index.html for non-API client routes
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(path.join(distPath, 'index.html'));
});

// Global safety error handlers so unexpected async errors don't crash the server
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception:', err);
});

// Start Express server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Garments Dashboard Server running on http://0.0.0.0:${PORT}`);
});
