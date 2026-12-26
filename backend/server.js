require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const postRoutes = require('./routes/posts');
const userRoutes = require('./routes/users');
const createRateLimiter = require('./middleware/rateLimit');

if (!process.env.MONGO_URI) {
  console.error('FATAL: MONGO_URI is missing in environment.');
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('FATAL: JWT_SECRET must be set and at least 16 characters long.');
  process.exit(1);
}

const app = express();

const defaultOrigins = [
  'http://localhost:5173',
  'https://frontend-chi-ivory-51.vercel.app',
];
const envOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin.replace(/\/$/, ''))) return callback(null, true);
      return callback(new Error('CORS origin denied'));
    },
    credentials: true,
  })
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '3mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'vibe-api', timestamp: new Date().toISOString() });
});

app.use('/api/auth', createRateLimiter({ windowMs: 60_000, max: 30 }), authRoutes);
app.use('/api/users', createRateLimiter({ windowMs: 60_000, max: 90 }), userRoutes);
app.use('/api/posts', createRateLimiter({ windowMs: 60_000, max: 120 }), postRoutes);

app.use((err, req, res, next) => {
  if (err && err.message === 'CORS origin denied') {
    return res.status(403).json({ message: 'Origin not allowed by CORS policy.' });
  }
  console.error('Unhandled error:', err?.message || err);
  return res.status(500).json({ message: 'Internal server error.' });
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected (collections: users, posts)');
    app.listen(PORT, () => console.log(`vibe API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
