const { getAllAccounts, getAllMembers } = require('./onlymonster');

/**
 * Держит в памяти карты platform_account_id -> имя страницы и
 * member_id -> имя оператора, обновляя их не чаще, чем раз в refreshMs.
 */
class DirectoryCache {
  constructor(refreshMs = 30 * 60 * 1000) {
    this.accounts = new Map(); // platform_account_id -> { name, username }
    this.members = new Map(); // member_id (string) -> displayName
    this.refreshMs = refreshMs;
    this.lastRefresh = 0;
    this.refreshing = null;
  }

  async _refresh() {
    if (this.refreshing) return this.refreshing;

    this.refreshing = (async () => {
      try {
        const [accounts, members] = await Promise.all([getAllAccounts(), getAllMembers()]);

        this.accounts.clear();
        for (const acc of accounts) {
          this.accounts.set(acc.platform_account_id, { name: acc.name, username: acc.username });
        }

        this.members.clear();
        for (const m of members) {
          this.members.set(String(m.id), m.customName || m.name);
        }

        this.lastRefresh = Date.now();
      } catch (err) {
        console.error('[directoryCache] Failed to refresh accounts/members:', err.message);
      } finally {
        this.refreshing = null;
      }
    })();

    return this.refreshing;
  }

  async _ensureFresh() {
    if (Date.now() - this.lastRefresh > this.refreshMs || (this.accounts.size === 0 && this.members.size === 0)) {
      await this._refresh();
    }
  }

  /** Читаемое имя страницы (аккаунта OnlyFans) по platform_account_id. */
  async getAccountLabel(platformAccountId) {
    await this._ensureFresh();
    const entry = this.accounts.get(platformAccountId);
    if (!entry) return platformAccountId;
    return entry.name || entry.username || platformAccountId;
  }

  /** Читаемое имя оператора по его OnlyMonster user_id. */
  async getMemberLabel(userId) {
    await this._ensureFresh();
    return this.members.get(String(userId)) || `User ${userId}`;
  }
}

module.exports = { DirectoryCache };
