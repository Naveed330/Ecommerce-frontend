// Per-process protection for public checkout endpoints. Use a shared rate limiter across replicas.
function checkoutRateLimit(maxRequests, windowMs = 10 * 60 * 1000) {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = clients.get(key);
    if (!entry || entry.reset <= now) {
      if (clients.size >= 10000) {
        for (const [ip, value] of clients) if (value.reset <= now) clients.delete(ip);
        if (clients.size >= 10000) return res.status(429).json({ message: 'Checkout is busy. Please try again later.' });
      }
      entry = { count: 0, reset: now + windowMs };
      clients.set(key, entry);
    }
    if (++entry.count > maxRequests) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ message: 'Too many checkout attempts. Please try again later.' });
    }
    return next();
  };
}

module.exports = { checkoutRateLimit };
