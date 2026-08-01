require('dotenv').config();

const express = require('express');

const { verifySignature, Deduper } = require('./lib/webhookSecurity');
const { formatViolation } = require('./lib/formatViolation');
const { sendTelegramMessage } = require('./lib/telegram');
const { DirectoryCache } = require('./lib/directoryCache');

const app = express();
const PORT = process.env.PORT || 3000;
const deduper = new Deduper();

const cacheMs = (Number(process.env.ACCOUNT_CACHE_MINUTES) || 30) * 60 * 1000;
const directoryCache = new DirectoryCache(cacheMs);

app.post('/webhook', express.raw({ type: 'application/json', limit: '2mb' }), async (req, res) => {
  const signature = req.headers['x-om-webhook-signature'];
  const timestamp = req.headers['x-om-webhook-timestamp'];
  const rawBody = req.body.toString('utf8');
  const secret = process.env.OM_WEBHOOK_SECRET;

  if (!verifySignature(rawBody, signature, timestamp, secret)) {
    console.warn('[webhook] Invalid signature — request rejected');
    return res.status(401).send('Invalid signature');
  }

  // Отвечаем сразу, обработку делаем после ответа — чтобы не словить таймаут.
  res.status(200).send('OK');

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (err) {
    console.error('[webhook] Failed to parse request body:', err.message);
    return;
  }

  const { type, payload } = event;

  // Этот бот реагирует только на нарушения живых операторов,
  // не на авто-сообщения через API.
  if (type !== 'firewall.message_guard.violation.user') {
    console.log(`[webhook] Event ${type} ignored (not a user violation)`);
    return;
  }

  const dedupKey = payload.violation_id;
  if (dedupKey && deduper.isDuplicate(dedupKey)) {
    console.log(`[webhook] Duplicate violation skipped: ${dedupKey}`);
    return;
  }

  try {
    const text = await formatViolation(payload, directoryCache);
    await sendTelegramMessage(text);
  } catch (err) {
    console.error('[webhook] Failed to format/send violation alert:', err.message);
  }
});

app.get('/health', (req, res) => res.status(200).send('OK'));

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
