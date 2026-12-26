const buckets = new Map();

function createRateLimiter({ windowMs = 60_000, max = 60, message = 'Too many requests. Please slow down.' } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || req.socket.remoteAddress || 'anon'}:${req.baseUrl || ''}`;
    const entry = buckets.get(key);

    if (!entry || now - entry.start > windowMs) {
      buckets.set(key, { start: now, count: 1 });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ message });
    }
    return next();
  };
}

// Periodically prune stale entries
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets.entries()) {
    if (now - entry.start > 120_000) buckets.delete(key);
  }
}, 60_000).unref();

module.exports = createRateLimiter;
