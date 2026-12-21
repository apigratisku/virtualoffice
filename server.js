const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const os = require('os');
const crypto = require('crypto');
const fs = require('fs');
const cookieParser = require('cookie-parser');

// Muat file .env di folder proyek kalau ada (tanpa dependency tambahan).
// Variabel yang sudah diset di environment proses tetap diprioritaskan.
(function loadDotEnv() {
  const envFile = path.join(__dirname, '.env');
  try {
    if (!fs.existsSync(envFile)) return;
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!match) continue;
      let value = match[2].trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[match[1]] === undefined) process.env[match[1]] = value;
    }
  } catch (e) {
    console.error('[VirtualOffice] Gagal membaca .env:', e.message);
  }
})();

const {
  BOTS_MAP,
  TELEGRAM_GROUP_ID,
  sendTelegramSync,
  loadHermesHistory,
  startTelegramWatcher
} = require('./hermes-sync');
const { runBotCompletion, testConnection } = require('./llm');
const { createAiStore, DEFAULT_BASE_URL } = require('./ai-store');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3400;
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.join(__dirname, 'data');

// Auth Configuration & User Management
const USERS_FILE = process.env.USERS_FILE || path.join(__dirname, 'users.json');

function getPersistentAuthSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const secretFile = path.join(DATA_DIR, '.auth-secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing) return existing;
    }
  } catch (e) {}
  const generated = crypto.randomBytes(48).toString('hex');
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
  } catch (e) {
    console.error('[VirtualOffice] Gagal menyimpan .auth-secret:', e.message);
  }
  return generated;
}

const AUTH_SECRET = getPersistentAuthSecret();
const SETTINGS_SECRET = process.env.SETTINGS_SECRET || AUTH_SECRET;
const aiStore = createAiStore({ dataDir: DATA_DIR, secret: SETTINGS_SECRET });

function defaultUsers() {
  const adminUsername = String(process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  return [
    {
      username: adminUsername,
      password: adminPassword,
      role: 'admin',
      name: 'Administrator',
      createdAt: new Date().toISOString()
    }
  ];
}

function loadUsers() {
  const fileExists = fs.existsSync(USERS_FILE);
  if (fileExists) {
    try {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (e) {
      console.error('[VirtualOffice] Gagal membaca users.json:', e.message);
    }
  }
  const seeded = defaultUsers();
  if (!fileExists) {
    saveUsers(seeded);
    if (!process.env.ADMIN_PASSWORD) {
      console.warn('[VirtualOffice] users.json belum ada — akun admin default dibuat (admin / admin123). Segera ganti password di halaman Admin atau set ADMIN_PASSWORD.');
    }
  }
  return seeded;
}

function saveUsers(users) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), { encoding: 'utf8', mode: 0o600 });
    try { fs.chmodSync(USERS_FILE, 0o600); } catch (e) {}
    return true;
  } catch (e) {
    console.error('[VirtualOffice] Gagal menyimpan users.json:', e.message);
    return false;
  }
}

const SESSION_COOKIE_NAME = 'vo_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function createAuthToken(username) {
  const ts = Date.now().toString();
  const data = `${username}:${ts}`;
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('hex');
  return `${Buffer.from(data).toString('base64url')}.${sig}`;
}

function verifyAuthToken(token) {
  const session = decodeAuthToken(token);
  return session ? session.username : false;
}

// Decode token -> { username, role, name, issuedAt } atau null kalau tidak valid.
function decodeAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64Data, sig] = parts;
  try {
    const data = Buffer.from(b64Data, 'base64url').toString('utf8');
    const [user, tsStr] = data.split(':');
    const users = loadUsers();
    const userObj = users.find(u => u.username === user);
    if (!userObj) return null;
    const ts = parseInt(tsStr, 10);
    if (isNaN(ts) || Date.now() - ts > SESSION_MAX_AGE_MS) return null;
    const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('hex');
    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    return {
      username: user,
      role: userObj.role || 'viewer',
      name: userObj.name || user,
      issuedAt: ts
    };
  } catch (e) {
    return null;
  }
}

app.use(cors());
app.use(express.json());
app.use(cookieParser());

// Public routes for Login & Logout
app.get(['/login', '/login.html'], (req, res) => {
  const token = req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null;
  if (verifyAuthToken(token)) {
    return res.redirect('/');
  }
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const users = loadUsers();
  const matched = users.find(u => u.username === username && u.password === password);
  if (matched) {
    const token = createAuthToken(matched.username);
    res.cookie(SESSION_COOKIE_NAME, token, {
      maxAge: SESSION_MAX_AGE_MS,
      httpOnly: true,
      sameSite: 'lax',
      path: '/'
    });
    return res.json({ success: true, redirect: '/', role: matched.role || 'viewer' });
  }
  return res.status(401).json({ error: 'Username atau password salah!' });
});

// Admin User Management API
app.get('/api/admin/users', (req, res) => {
  const session = decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
  if (!session || session.role !== 'admin') {
    return res.status(403).json({ error: 'Hanya administrator yang dapat melihat data user.' });
  }
  const users = loadUsers().map(u => ({
    username: u.username,
    role: u.role || 'viewer',
    name: u.name || u.username,
    createdAt: u.createdAt || null
  }));
  res.json({ users, currentUser: session.username });
});

app.post('/api/admin/users', (req, res) => {
  const session = decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
  if (!session || session.role !== 'admin') {
    return res.status(403).json({ error: 'Hanya administrator yang dapat menambah user.' });
  }
  const { username, password, role, name } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi!' });
  }
  const cleanUsername = String(username).trim();
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
    return res.status(400).json({ error: 'Username harus 3-30 karakter (huruf, angka, _, ., -).' });
  }
  const users = loadUsers();
  if (users.some(u => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
    return res.status(400).json({ error: `User '${cleanUsername}' sudah terdaftar!` });
  }
  const newUser = {
    username: cleanUsername,
    password: String(password),
    role: role === 'admin' ? 'admin' : 'viewer',
    name: name ? String(name).trim() : cleanUsername,
    createdAt: new Date().toISOString()
  };
  users.push(newUser);
  saveUsers(users);
  res.json({ success: true, message: `User '${cleanUsername}' berhasil ditambahkan.`, user: {
    username: newUser.username,
    role: newUser.role,
    name: newUser.name,
    createdAt: newUser.createdAt
  }});
});

app.put('/api/admin/users/:username', (req, res) => {
  const session = decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
  if (!session || session.role !== 'admin') {
    return res.status(403).json({ error: 'Hanya administrator yang dapat mengubah user.' });
  }
  const targetUser = req.params.username;
  const { password, role, name } = req.body || {};
  const users = loadUsers();
  const idx = users.findIndex(u => u.username === targetUser);
  if (idx === -1) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }
  if (password) {
    users[idx].password = String(password);
  }
  if (role && (role === 'admin' || role === 'viewer')) {
    if (users[idx].role === 'admin' && role !== 'admin') {
      const adminCount = users.filter(u => u.role === 'admin').length;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Tidak dapat mengubah role admin terakhir!' });
      }
    }
    users[idx].role = role;
  }
  if (name) {
    users[idx].name = String(name).trim();
  }
  saveUsers(users);
  res.json({ success: true, message: `User '${targetUser}' berhasil diperbarui.` });
});

app.delete('/api/admin/users/:username', (req, res) => {
  const session = decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
  if (!session || session.role !== 'admin') {
    return res.status(403).json({ error: 'Hanya administrator yang dapat menghapus user.' });
  }
  const targetUser = req.params.username;
  if (targetUser === session.username) {
    return res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri saat ini.' });
  }
  const users = loadUsers();
  const userToDelete = users.find(u => u.username === targetUser);
  if (!userToDelete) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }
  if (userToDelete.role === 'admin') {
    const adminCount = users.filter(u => u.role === 'admin').length;
    if (adminCount <= 1) {
      return res.status(400).json({ error: 'Tidak dapat menghapus admin terakhir pada sistem!' });
    }
  }
  const filtered = users.filter(u => u.username !== targetUser);
  saveUsers(filtered);
  res.json({ success: true, message: `User '${targetUser}' berhasil dihapus.` });
});

// ============================================================
// Pengaturan AI per-user: Base URL, API Key, Model
// Semua user yang sudah login boleh mengatur miliknya sendiri.
// API key tidak pernah dikirim balik ke frontend (hanya masked).
// ============================================================
function getRequestSession(req) {
  return decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
}

app.get('/api/ai/settings', (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.json(aiStore.getSummary(session.username));
});

app.put('/api/ai/settings', (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { baseUrl, model, apiKey, clearApiKey } = req.body || {};
  try {
    const settings = aiStore.save(session.username, {
      baseUrl,
      model,
      apiKey,
      clearApiKey: clearApiKey === true
    });
    res.json({
      success: true,
      message: clearApiKey === true
        ? 'Pengaturan AI disimpan dan API Key dihapus.'
        : (settings.hasApiKey
          ? 'Pengaturan AI berhasil disimpan.'
          : 'Base URL & model disimpan, tetapi API Key belum diisi sehingga bot belum bisa memanggil model.'),
      settings
    });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Gagal menyimpan pengaturan AI.' });
  }
});

app.delete('/api/ai/settings', (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const settings = aiStore.remove(session.username);
  res.json({ success: true, message: 'Pengaturan AI dihapus.', settings });
});

app.post('/api/ai/test', async (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { baseUrl, model, apiKey } = req.body || {};
  const saved = aiStore.getConfig(session.username);
  const key = (typeof apiKey === 'string' && apiKey.trim())
    ? apiKey.trim()
    : (saved ? saved.apiKey : '');
  const base = (baseUrl && String(baseUrl).trim())
    ? String(baseUrl).trim()
    : (saved ? saved.baseUrl : DEFAULT_BASE_URL);
  const mdl = (model && String(model).trim())
    ? String(model).trim()
    : (saved ? saved.model : '');

  if (!key) {
    return res.status(400).json({ error: 'API Key belum diisi dan belum ada API Key tersimpan.' });
  }
  if (!mdl) {
    return res.status(400).json({ error: 'Nama model belum diisi.' });
  }

  try {
    const result = await testConnection({ baseUrl: base, apiKey: key, model: mdl });
    const shortReply = String(result.text || '').slice(0, 160);
    res.json({
      success: true,
      message: `Koneksi berhasil (${result.latencyMs} ms) — model menjawab: "${shortReply}"`,
      latencyMs: result.latencyMs,
      reply: shortReply,
      model: result.model
    });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Tes koneksi gagal.' });
  }
});

// Identitas sesi yang sedang login — dipakai frontend untuk memutuskan
// tampilan read-only (viewer) atau kontrol penuh (admin).
app.get('/api/session', (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const ai = aiStore.getSummary(session.username);
  res.json({
    username: session.username,
    name: session.name,
    role: session.role,
    canCommand: session.role === 'admin',
    aiConfigured: Boolean(ai.hasApiKey && ai.model)
  });
});

app.all('/api/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  if (req.method === 'GET') {
    return res.redirect('/login.html');
  }
  return res.json({ success: true, redirect: '/login.html' });
});

// Authentication Guard Middleware for Protected Assets & APIs
app.use((req, res, next) => {
  if (req.path === '/login' || req.path === '/login.html' || req.path === '/api/login') {
    return next();
  }
  const token = req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null;
  if (verifyAuthToken(token)) {
    return next();
  }
  if (req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Unauthorized. Silakan login terlebih dahulu.' });
  }
  return res.redirect('/login.html');
});

// Viewer Guard Middleware — user view-only TIDAK boleh mengubah apa pun:
// kirim perintah, menghapus pesan, atau memicu eksekusi bot.
// Semua endpoint baca (GET /api/status, /api/bots, /api/history, /api/events)
// tetap terbuka supaya viewer bisa memantau aktivitas 3D secara realtime.
app.use((req, res, next) => {
  if (req.method === 'GET' || req.path === '/api/session' || req.path === '/api/logout') {
    return next();
  }
  const session = decodeAuthToken(req.cookies ? req.cookies[SESSION_COOKIE_NAME] : null);
  if (session && session.role === 'viewer') {
    return res.status(403).json({
      error: 'Akses ditolak. Akun ini hanya bisa melihat aktivitas (view-only).',
      code: 'VIEWER_READ_ONLY'
    });
  }
  return next();
});

// Protected static files (dashboard HTML, JS, CSS, vendor)
app.use(express.static(path.join(__dirname, 'public')));

// Halaman admin: pengaturan API key/model + manajemen user (khusus admin)
app.get(['/admin', '/admin/'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Server Sent Events (SSE) clients
let sseClients = [];

function broadcastEvent(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach(client => {
    try {
      client.res.write(payload);
    } catch (e) {
      // client disconnected
    }
  });
}

// Bot state definitions
const BOTS = {
  draven: {
    id: 'draven',
    handle: '@ntbdev_dravenbot',
    name: 'NOC Draven',
    role: 'Network Operations Center',
    department: 'Infrastructure, OLT, Routing & Firewall',
    accentColor: '#ef4444',
    state: 'IDLE',
    currentTask: null,
    targetLocation: 'pantry',
    reaction: null,
    stats: { tasksCompleted: 145, uptime: '99.98%', latency: '2.4ms' }
  },
  ahri: {
    id: 'ahri',
    handle: '@ntbdev_ahribot',
    name: 'CS Ahri',
    role: 'Customer Service & Support',
    department: 'Client Tickets, Followup & Billing',
    accentColor: '#ec4899',
    state: 'IDLE',
    currentTask: null,
    targetLocation: 'pantry',
    reaction: null,
    stats: { ticketsSolved: 92, satisfaction: '99.2%', activeClients: 320 }
  },
  darius: {
    id: 'darius',
    handle: '@ntbdev_dariusbot',
    name: 'NOC Darius',
    role: 'System Reliability & DevOps',
    department: 'Database, Docker/Proxmox & Security',
    accentColor: '#3b82f6',
    state: 'IDLE',
    currentTask: null,
    targetLocation: 'pantry',
    reaction: null,
    stats: { backupsToday: 14, containersUp: 28, patchesApplied: 6 }
  }
};

// Seed / Initial Chat History
let chatHistory = [
  {
    id: 'msg_init_1',
    sender: 'System Bot',
    handle: '@system',
    role: 'system',
    text: '🚀 VirtualOffice aktif. Buka halaman Admin untuk mengatur API Key & Model AI, lalu mention @draven, @ahri, atau @darius untuk mulai bekerja.',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    reactions: { '⚡': 3 }
  }
];

// Load actual message history from Hermes profile SQLite DBs on startup
loadHermesHistory(20).then(syncedMessages => {
  if (syncedMessages && syncedMessages.length > 0) {
    chatHistory = syncedMessages;
    console.log(`[VirtualOffice] Loaded ${syncedMessages.length} real messages from Hermes Telegram history.`);
  }
});

// Start background watcher for new messages coming directly from Telegram
const seenTelegramUserMessages = new Set();

startTelegramWatcher(newMessages => {
  newMessages.forEach(msg => {
    // 1. Inbound User Command from Telegram
    if (msg.role === 'user') {
      const textTrimmed = (msg.text || '').trim();
      if (!textTrimmed) return;

      const dedupKey = `${textTrimmed}_${Math.floor((msg.rawTs || 0) / 3)}`;
      if (seenTelegramUserMessages.has(dedupKey)) {
        return;
      }
      seenTelegramUserMessages.add(dedupKey);
      if (seenTelegramUserMessages.size > 300) {
        seenTelegramUserMessages.clear();
      }

      const formatted = {
        id: msg.id,
        sender: msg.sender,
        handle: msg.handle,
        role: 'user',
        botId: msg.botId,
        text: msg.text,
        timestamp: new Date((msg.rawTs || Date.now() / 1000) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        reactions: { '💬': 1 }
      };
      chatHistory.push(formatted);
      broadcastEvent('chat_message', formatted);

      // Detect which bot was mentioned!
      // Sama seperti jalur /api/chat: hanya '@mention' atau handle penuh
      // yang dianggap sebutan eksplisit. Nama di tengah kalimat bukan.
      const lower = textTrimmed.toLowerCase();
      const targetBots = new Set();

      if (lower.includes('@ntbdev_dravenbot') || lower.includes('@draven')) {
        targetBots.add('draven');
      }
      if (lower.includes('@ntbdev_ahribot') || lower.includes('@ahri')) {
        targetBots.add('ahri');
      }
      if (lower.includes('@ntbdev_dariusbot') || lower.includes('@darius')) {
        targetBots.add('darius');
      }

      // TIDAK ADA fallback ke msg.botId. Fallback itu membuat bot yang tidak
      // disebut ikut merespons; hanya mention '@bot' yang men-trigger.
      // Kalau kosong, pesan tetap tampil di chat tapi semua bot diam.

      // Animate each addressed bot in 3D to WORKING!
      targetBots.forEach(targetId => {
        const bot = BOTS[targetId];
        if (bot) {
          bot.state = 'WORKING';
          bot.currentTask = msg.text;
          bot.targetLocation = 'desk';
          broadcastEvent('bot_state_change', {
            botId: targetId,
            state: 'WORKING',
            targetLocation: 'desk',
            currentTask: msg.text,
            bubbleText: `⚡ [Telegram] ${msg.text.substring(0, 26)}...`,
            action: 'typing'
          });
        }
      });
    }

    // 2. Intermediate Tool Execution by Bot
    else if (msg.role === 'tool' && msg.botId && BOTS[msg.botId]) {
      const bot = BOTS[msg.botId];
      broadcastEvent('bot_state_change', {
        botId: msg.botId,
        state: 'WORKING',
        targetLocation: 'desk',
        currentTask: 'Menjalankan tools sistem...',
        bubbleText: `⚙️ [${bot.handle}] Menjalankan perintah...`,
        action: 'typing'
      });
    }

    // 3. Bot Reply Completed from Telegram
    else if (msg.role === 'bot' && msg.botId && BOTS[msg.botId]) {
      if (!chatHistory.some(m => m.id === msg.id)) {
        const formatted = {
          id: msg.id,
          sender: msg.sender,
          handle: msg.handle,
          role: 'bot',
          botId: msg.botId,
          text: msg.text,
          timestamp: new Date((msg.rawTs || Date.now() / 1000) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          reactions: { '⚡': 1 }
        };
        chatHistory.push(formatted);
        broadcastEvent('chat_message', formatted);
      }

      const bot = BOTS[msg.botId];
      bot.state = 'FINISHED';
      broadcastEvent('bot_state_change', {
        botId: msg.botId,
        state: 'FINISHED',
        targetLocation: 'desk',
        currentTask: null,
        bubbleText: `✅ [${bot.handle}] Tugas Telegram selesai!`,
        action: 'finished'
      });

      setTimeout(() => {
        broadcastEvent('bot_state_change', {
          botId: msg.botId,
          state: 'IDLE',
          targetLocation: 'schedule',
          currentTask: null,
          bubbleText: null,
          action: 'standby'
        });
      }, 5000);
    }
  });
});

// API Routes
app.get('/api/status', (req, res) => {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const session = getRequestSession(req);
  const aiSummary = session ? aiStore.getSummary(session.username) : null;

  res.json({
    hostname: os.hostname(),
    uptime: os.uptime(),
    loadavg: os.loadavg(),
    memory: {
      total: Math.round(totalMem / (1024 * 1024)),
      used: Math.round(usedMem / (1024 * 1024)),
      free: Math.round(freeMem / (1024 * 1024)),
      percentage: Math.round((usedMem / totalMem) * 100)
    },
    bots: BOTS,
    model: aiSummary && aiSummary.hasApiKey && aiSummary.model ? aiSummary.model : null,
    aiConfigured: Boolean(aiSummary && aiSummary.hasApiKey && aiSummary.model),
    telegramGroup: TELEGRAM_GROUP_ID || null
  });
});

app.get('/api/bots', (req, res) => {
  res.json(BOTS);
});

app.get('/api/history', (req, res) => {
  res.json(chatHistory);
});

// SSE Route
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = { id: clientId, res };
  sseClients.push(newClient);

  // Send initial state
  res.write(`event: init\ndata: ${JSON.stringify({ bots: BOTS, history: chatHistory })}\n\n`);

  req.on('close', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
  });
});

// Clear all chat history endpoint
app.all(['/api/chat/clear'], (req, res) => {
  chatHistory = [];
  broadcastEvent('chat_cleared', { success: true });
  return res.json({ success: true, message: 'Semua riwayat chat berhasil dibersihkan.' });
});

// Delete specific single message endpoint
app.delete('/api/chat/message/:id', (req, res) => {
  const msgId = req.params.id;
  const initialLength = chatHistory.length;
  chatHistory = chatHistory.filter(m => m.id !== msgId);
  broadcastEvent('message_deleted', { messageId: msgId });
  return res.json({ success: true, messageId: msgId, removed: chatHistory.length < initialLength });
});

// POST Chat message — proses dengan API Key & Model milik user yang login
app.post('/api/chat', async (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { text } = req.body || {};
  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const promptText = String(text).trim();
  const messageId = `msg_${Date.now()}`;
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const senderName = session.name || session.username;
  const senderHandle = `@${session.username}`;

  // Ambil konfigurasi AI milik user saat pesan dikirim (bukan saat balasan selesai),
  // supaya perubahan setting di tengah proses tidak mengubah request yang berjalan.
  const aiConfig = aiStore.getConfig(session.username);

  const newMessage = {
    id: messageId,
    sender: senderName,
    handle: senderHandle,
    role: 'user',
    text: promptText,
    timestamp,
    reactions: {}
  };

  chatHistory.push(newMessage);

  // Detect mentioned bots.
  // WAJIB pakai prefix '@' (mention Telegram) atau handle penuh.
  // Cukup mencocokkan nama tanpa '@' membuat bot merespons kalau namanya
  // muncul di tengah kalimat, dan itu bukan sebutan ke dia.
  const lower = promptText.toLowerCase();
  const mentionedBots = [];

  if (lower.includes('@ntbdev_dravenbot') || lower.includes('@draven')) {
    mentionedBots.push('draven');
  }
  if (lower.includes('@ntbdev_ahribot') || lower.includes('@ahri')) {
    mentionedBots.push('ahri');
  }
  if (lower.includes('@ntbdev_dariusbot') || lower.includes('@darius')) {
    mentionedBots.push('darius');
  }

  // Tidak ada mention sama sekali -> jangan jalankan bot apa pun.
  // Hanya menampilkan pesan user (bot diam) sampai ada '@bot' eksplisit.

  // Broadcast user message immediately
  broadcastEvent('chat_message', newMessage);

  // If bots mentioned, trigger execution via LLM API
  if (mentionedBots.length > 0) {
    // Add eyes reaction
    newMessage.reactions['👀'] = (newMessage.reactions['👀'] || 0) + mentionedBots.length;
    broadcastEvent('message_reaction', { messageId, reactions: newMessage.reactions });

    // Handle each mentioned bot
    for (const botId of mentionedBots) {
      const bot = BOTS[botId];
      bot.state = 'WORKING';
      bot.currentTask = promptText;
      bot.targetLocation = 'desk';
      bot.reaction = '👀';

      broadcastEvent('bot_state_change', {
        botId,
        state: 'WORKING',
        targetLocation: 'desk',
        currentTask: promptText,
        bubbleText: aiConfig
          ? `👀 [${bot.handle} memproses via ${aiConfig.model}...]`
          : `👀 [${bot.handle} menunggu API Key & Model diatur...]`,
        action: 'reading_and_walking'
      });

      // Proses balasan secara asinkron supaya POST /api/chat langsung membalas.
      (async () => {
        try {
          let replyText = '';
          let ok = true;

          if (!aiConfig) {
            ok = false;
            replyText = `⚠️ API Key dan model AI belum diatur untuk akun "${session.username}". Buka halaman Admin → bagian "API Key & Model AI", isi Base URL, API Key, dan Model, lalu simpan. Setelah itu kirim ulang perintah ini.`;
          } else {
            try {
              const result = await runBotCompletion(bot, promptText, aiConfig);
              replyText = result.text;
            } catch (llmErr) {
              ok = false;
              console.error(`[LLM ${botId} error]:`, llmErr.message);
              replyText = `⚠️ [${bot.handle}] Gagal memproses via model ${aiConfig.model}: ${llmErr.message}`;
            }
          }

          // Bot Finished
          bot.state = 'FINISHED';
          bot.reaction = ok ? '✅' : '⚠️';

          const botMessage = {
            id: `msg_bot_${botId}_${Date.now()}`,
            sender: bot.name,
            handle: bot.handle,
            role: 'bot',
            botId,
            text: replyText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            reactions: ok ? { '⚡': 1 } : { '⚠️': 1 }
          };

          chatHistory.push(botMessage);
          broadcastEvent('chat_message', botMessage);

          // Update user message reaction
          if (ok) {
            newMessage.reactions['✅'] = (newMessage.reactions['✅'] || 0) + 1;
          } else {
            newMessage.reactions['⚠️'] = (newMessage.reactions['⚠️'] || 0) + 1;
          }
          broadcastEvent('message_reaction', { messageId, reactions: newMessage.reactions });

          broadcastEvent('bot_state_change', {
            botId,
            state: 'FINISHED',
            targetLocation: 'pantry',
            currentTask: null,
            bubbleText: ok ? `✅ [${bot.handle} selesai!]` : `⚠️ [${bot.handle} gagal]`,
            action: 'returning_to_pantry'
          });

          // Teruskan ke Telegram kalau integrasi Hermes opsional aktif.
          if (ok) {
            const tgSyncText = `🤖 [${bot.handle} - VirtualOffice Sync]\n${replyText}`;
            sendTelegramSync(botId, tgSyncText).catch(() => {});
          }

          // Return to IDLE after 6 seconds
          setTimeout(() => {
            bot.state = 'IDLE';
            bot.reaction = null;
            bot.targetLocation = 'pantry';

            broadcastEvent('bot_state_change', {
              botId,
              state: 'IDLE',
              targetLocation: 'pantry',
              currentTask: null,
              bubbleText: `☕ [${bot.handle} standby di pantry]`,
              action: 'chilling'
            });
          }, 6000);

        } catch (execErr) {
          console.error(`[Error executing bot ${botId}]:`, execErr);
          bot.state = 'IDLE';
          bot.reaction = null;
          bot.targetLocation = 'pantry';
          broadcastEvent('bot_state_change', {
            botId,
            state: 'IDLE',
            targetLocation: 'pantry',
            currentTask: null,
            bubbleText: `⚠️ [${bot.handle} gagal eksekusi]`,
            action: 'chilling'
          });
        }
      })();
    }
  }

  res.json({ success: true, message: newMessage, mentionedBots });
});

server.listen(PORT, HOST, () => {
  console.log(`[VirtualOffice] Backend running on http://${HOST}:${PORT}`);
  console.log(`[VirtualOffice] Halaman admin: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/admin`);
});
