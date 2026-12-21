'use strict';

/**
 * Penyimpanan pengaturan AI per-user (Base URL, API Key, Model).
 *
 * - Disimpan di `data/ai-settings.json` (tidak ikut Git, lihat .gitignore).
 * - API key dienkripsi AES-256-GCM dengan kunci turunan dari AUTH_SECRET /
 *   SETTINGS_SECRET. API key asli tidak pernah dikirim balik ke browser;
 *   frontend hanya menerima status `hasApiKey` dan `apiKeyMasked`.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

function deriveKey(secret) {
  return crypto.createHash('sha256').update(`virtualoffice-ai-settings:${secret}`).digest();
}

function encryptSecret(plainText, secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(secret), iv);
  const ct = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ct.toString('base64')
  };
}

function decryptSecret(box, secret) {
  if (!box || typeof box !== 'object' || !box.iv || !box.tag || !box.ct) {
    return null;
  }
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      deriveKey(secret),
      Buffer.from(box.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(box.tag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(box.ct, 'base64')),
      decipher.final()
    ]);
    return plain.toString('utf8');
  } catch (e) {
    return null;
  }
}

function maskApiKey(key) {
  if (!key) return null;
  const s = String(key);
  if (s.length <= 4) return '••••';
  return `••••••••${s.slice(-4)}`;
}

function normalizeBaseUrl(raw) {
  const value = String(raw || '').trim().replace(/\/+$/, '');
  if (!value) throw new Error('Base URL wajib diisi (contoh: https://api.openai.com/v1).');
  if (value.length > 500) throw new Error('Base URL terlalu panjang.');
  let parsed;
  try {
    parsed = new URL(value);
  } catch (e) {
    throw new Error('Base URL tidak valid.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL harus diawali http:// atau https://.');
  }
  return value;
}

function normalizeModel(raw) {
  const value = String(raw || '').trim();
  if (!value) throw new Error('Nama model wajib diisi (contoh: gpt-4o-mini).');
  if (value.length > 200) throw new Error('Nama model terlalu panjang.');
  if (/[\r\n]/.test(value)) throw new Error('Nama model tidak valid.');
  return value;
}

function createAiStore(options = {}) {
  const dataDir = options.dataDir || path.join(__dirname, 'data');
  const settingsFile = options.settingsFile || path.join(dataDir, 'ai-settings.json');
  const secret = String(options.secret || '');
  if (!secret) throw new Error('Secret untuk ai-store wajib diisi.');

  function ensureDataDir() {
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
  }

  function readAll() {
    try {
      if (!fs.existsSync(settingsFile)) return { users: {} };
      const raw = fs.readFileSync(settingsFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.users || typeof parsed.users !== 'object') {
        return { users: {} };
      }
      return parsed;
    } catch (e) {
      console.error('[AI Store] Gagal membaca ai-settings.json:', e.message);
      return { users: {} };
    }
  }

  function writeAll(store) {
    ensureDataDir();
    const tmp = `${settingsFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, settingsFile);
    try { fs.chmodSync(settingsFile, 0o600); } catch (e) {}
  }

  function getEntry(username) {
    const store = readAll();
    const entry = store.users[username];
    return entry && typeof entry === 'object' ? entry : null;
  }

  /** Ringkasan aman untuk frontend: tanpa API key asli. */
  function getSummary(username) {
    const entry = getEntry(username);
    if (!entry) {
      return {
        username,
        baseUrl: DEFAULT_BASE_URL,
        model: '',
        hasApiKey: false,
        apiKeyMasked: null,
        updatedAt: null,
        defaultBaseUrl: DEFAULT_BASE_URL
      };
    }
    const key = entry.apiKey ? decryptSecret(entry.apiKey, secret) : null;
    return {
      username,
      baseUrl: entry.baseUrl || DEFAULT_BASE_URL,
      model: entry.model || '',
      hasApiKey: Boolean(key),
      apiKeyMasked: maskApiKey(key),
      updatedAt: entry.updatedAt || null,
      defaultBaseUrl: DEFAULT_BASE_URL
    };
  }

  /** Konfigurasi siap pakai untuk memanggil API. Null kalau belum lengkap. */
  function getConfig(username) {
    const entry = getEntry(username);
    if (!entry) return null;
    const apiKey = entry.apiKey ? decryptSecret(entry.apiKey, secret) : null;
    const model = (entry.model || '').trim();
    const baseUrl = (entry.baseUrl || DEFAULT_BASE_URL).trim();
    if (!apiKey || !model || !baseUrl) return null;
    return { baseUrl, model, apiKey };
  }

  /**
   * Simpan pengaturan milik user.
   * - `apiKey` kosong/tidak dikirim: key lama dipertahankan.
   * - `clearApiKey: true`: hapus key tersimpan.
   */
  function save(username, input = {}) {
    const store = readAll();
    const prev = store.users[username] && typeof store.users[username] === 'object'
      ? store.users[username]
      : {};

    const baseUrl = input.baseUrl !== undefined && String(input.baseUrl).trim() !== ''
      ? normalizeBaseUrl(input.baseUrl)
      : (prev.baseUrl || DEFAULT_BASE_URL);
    const model = normalizeModel(input.model !== undefined ? input.model : prev.model);

    let apiKeyBox = prev.apiKey || null;
    if (input.clearApiKey === true) {
      apiKeyBox = null;
    } else if (typeof input.apiKey === 'string' && input.apiKey.trim() !== '') {
      const cleanKey = input.apiKey.trim();
      if (cleanKey.length > 1000) throw new Error('API Key terlalu panjang.');
      if (/[\r\n]/.test(cleanKey)) throw new Error('API Key tidak valid.');
      apiKeyBox = encryptSecret(cleanKey, secret);
    }

    const entry = {
      baseUrl,
      model,
      updatedAt: new Date().toISOString()
    };
    if (apiKeyBox) entry.apiKey = apiKeyBox;

    store.users[username] = entry;
    writeAll(store);
    return getSummary(username);
  }

  function remove(username) {
    const store = readAll();
    if (store.users[username]) {
      delete store.users[username];
      writeAll(store);
    }
    return getSummary(username);
  }

  return {
    settingsFile,
    defaultBaseUrl: DEFAULT_BASE_URL,
    getSummary,
    getConfig,
    save,
    remove
  };
}

module.exports = {
  createAiStore,
  DEFAULT_BASE_URL
};
