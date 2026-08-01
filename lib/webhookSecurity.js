const crypto = require('crypto');

/**
 * Проверяет HMAC-SHA256 подпись вебхука OnlyMonster.
 * signedContent = `${timestamp}.${rawBody}`
 */
function verifySignature(rawBody, signature, timestamp, secret) {
  if (!signature || !timestamp || !secret) return false;

  const payload = `${timestamp}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');

  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Дедупликация в памяти по violation_id (стабилен между ретраями,
 * в отличие от x-om-webhook-id, который меняется на каждую попытку).
 */
class Deduper {
  constructor(ttlMs = 10 * 60 * 1000) {
    this.seen = new Map();
    this.ttlMs = ttlMs;
  }

  isDuplicate(key) {
    this._cleanup();
    if (this.seen.has(key)) return true;
    this.seen.set(key, Date.now() + this.ttlMs);
    return false;
  }

  _cleanup() {
    const now = Date.now();
    for (const [key, expiry] of this.seen) {
      if (expiry < now) this.seen.delete(key);
    }
  }
}

module.exports = { verifySignature, Deduper };
