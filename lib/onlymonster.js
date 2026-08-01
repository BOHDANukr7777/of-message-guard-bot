const BASE_URL = 'https://omapi.onlymonster.ai';

function authHeaders() {
  const token = process.env.OM_API_TOKEN;
  if (!token) throw new Error('OM_API_TOKEN не задан');
  return { 'x-om-auth-token': token };
}

async function omGet(path, params = {}) {
  const url = new URL(BASE_URL + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  }

  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`OnlyMonster API ${res.status} ${path}: ${body}`);
  }
  return res.json();
}

/** Получить список всех подключённых аккаунтов (с пагинацией). */
async function getAllAccounts() {
  const accounts = [];
  let cursor;
  do {
    const data = await omGet('/api/v0/accounts', { limit: 200, cursor });
    accounts.push(...data.accounts);
    cursor = data.nextCursor;
  } while (cursor);
  return accounts;
}

/** Получить всех участников организации (с пагинацией, максимум 50 за раз). */
async function getAllMembers() {
  const members = [];
  let offset = 0;
  const limit = 50;
  // API не возвращает признак "есть ли ещё страницы" явно — останавливаемся,
  // когда страница вернула меньше, чем запрошенный limit.
  while (true) {
    const data = await omGet('/api/v0/members', { limit, offset });
    members.push(...data.users);
    if (data.users.length < limit) break;
    offset += limit;
  }
  return members;
}

module.exports = { getAllAccounts, getAllMembers };
