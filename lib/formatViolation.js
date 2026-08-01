function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const CONTEXT_LABELS = {
  message: 'Direct message',
  mass_message: 'Mass message',
  post: 'Post',
  comment: 'Comment',
  auto_message: 'Auto message',
};

/**
 * Формирует текст алерта для события firewall.message_guard.violation.user.
 * directoryCache используется, чтобы показать реальное имя страницы и оператора
 * вместо голых ID.
 */
async function formatViolation(payload, directoryCache) {
  const accountLabel = await directoryCache
    .getAccountLabel(payload.account?.platform_account_id)
    .catch(() => payload.account?.platform_account_id ?? '?');

  const operatorLabel = await directoryCache
    .getMemberLabel(payload.user_id)
    .catch(() => `User ${payload.user_id}`);

  const contextLabel = CONTEXT_LABELS[payload.context] || payload.context;

  const words = (payload.violation?.restricted_words || []).map(esc).join(', ') || '—';
  const topics = (payload.violation?.topics || []).map(esc).join(', ') || '—';

  const messagePreview = esc(payload.message || '').slice(0, 300);

  const lines = [
    `🚨 <b>Message Guard violation</b>`,
    `Operator: <b>${esc(operatorLabel)}</b>`,
    `Page: <b>${esc(accountLabel)}</b>`,
    `Context: ${esc(contextLabel)}`,
    `Restricted words: ${words}`,
    `Topics: ${topics}`,
    `Message: "${messagePreview}"`,
  ];

  if (payload.chat_link) {
    lines.push(`<a href="${payload.chat_link}">Open chat</a>`);
  }

  return lines.join('\n');
}

module.exports = { formatViolation };
