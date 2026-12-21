'use strict';

/**
 * Integrasi OPSIONAL ke Hermes CLI / Telegram.
 *
 * VirtualOffice tidak membutuhkan Hermes untuk menjalankan bot: balasan bot
 * sekarang memakai API key + model milik user (lihat llm.js & ai-store.js).
 * Modul ini hanya jembatan tambahan kalau server punya Hermes terpasang:
 *
 *   - meneruskan balasan bot ke grup Telegram   (butuh TELEGRAM_GROUP_ID)
 *   - memuat riwayat chat dari profil Hermes    (butuh Hermes + state.db)
 *   - memantau pesan Telegram baru di state.db  (butuh Hermes + state.db)
 *
 * Kalau Hermes tidak ada, semua fungsi di sini aman (no-op / array kosong).
 * Session ID dan ID grup Telegram bisa diatur lewat environment variable:
 *   HERMES_ENABLED=1|0, HERMES_PROFILES_DIR, TELEGRAM_GROUP_ID,
 *   HERMES_SESSION_DRAVEN, HERMES_SESSION_AHRI, HERMES_SESSION_DARIUS
 */

const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BOTS_MAP = {
  draven: {
    id: 'draven',
    profile: 'draven',
    handle: '@ntbdev_dravenbot',
    name: 'NOC Draven',
    role: 'Network Operations Center',
    accentColor: '#ef4444'
  },
  ahri: {
    id: 'ahri',
    profile: 'ahri',
    handle: '@ntbdev_ahribot',
    name: 'CS Ahri',
    role: 'Customer Service & Support',
    accentColor: '#ec4899'
  },
  darius: {
    id: 'darius',
    profile: 'darius',
    handle: '@ntbdev_dariusbot',
    name: 'NOC Darius',
    role: 'System Reliability & DevOps',
    accentColor: '#3b82f6'
  }
};

const TELEGRAM_GROUP_ID = process.env.TELEGRAM_GROUP_ID || '';

function getProfilesDir() {
  return process.env.HERMES_PROFILES_DIR || path.join(os.homedir(), '.hermes', 'profiles');
}

function isHermesAvailable() {
  if (process.env.HERMES_ENABLED === '0') return false;
  if (process.env.HERMES_ENABLED === '1') return true;
  return ['/usr/local/bin/hermes', '/usr/bin/hermes'].some(p => {
    try { return fs.existsSync(p); } catch (e) { return false; }
  });
}

function getSessionId(botId) {
  const envKey = `HERMES_SESSION_${String(botId).toUpperCase()}`;
  return process.env[envKey] || '';
}

function getProfilesDirSafe() {
  const dir = getProfilesDir();
  try { return fs.existsSync(dir) ? dir : null; } catch (e) { return null; }
}

// 1. Jalankan Hermes CLI (opsional, tidak dipakai untuk balasan chat utama)
function executeHermesBot(botId, prompt) {
  return new Promise(resolve => {
    const bot = BOTS_MAP[botId];
    if (!bot) return resolve({ success: false, error: 'Unknown bot profile' });
    if (!isHermesAvailable()) {
      return resolve({
        success: false,
        output: `⚠️ [${bot.handle}] Hermes tidak terpasang di server ini. Atur API Key & Model AI di halaman Admin.`
      });
    }

    const args = ['-p', bot.profile];
    const sessionId = getSessionId(botId);
    if (sessionId) args.push('--resume', sessionId);
    args.push('-z', prompt);

    const startTime = Date.now();
    execFile('hermes', args, {
      timeout: 600000,
      maxBuffer: 8 * 1024 * 1024
    }, (error, stdout, stderr) => {
      const elapsedMs = Date.now() - startTime;
      if (error) {
        console.error(`[Hermes ${botId} error in ${elapsedMs}ms]:`, error.message);
        if (stderr) console.error('[Hermes stderr]:', stderr);
        return resolve({
          success: false,
          output: `⚠️ [${bot.handle} error]: Gagal memproses perintah via Hermes engine (${error.message}).`,
          elapsedMs
        });
      }

      let cleanOutput = (stdout || '').trim();
      if (!cleanOutput) {
        cleanOutput = `Perintah "${prompt.substring(0, 40)}" berhasil dieksekusi oleh ${bot.name}.`;
      }
      return resolve({ success: true, output: cleanOutput, elapsedMs });
    });
  });
}

// 2. Teruskan pesan ke grup Telegram lewat Hermes (opsional)
function sendTelegramSync(botId, text) {
  return new Promise(resolve => {
    const bot = BOTS_MAP[botId] || BOTS_MAP.draven;
    if (!TELEGRAM_GROUP_ID || !isHermesAvailable()) return resolve(false);

    const env = Object.assign({}, process.env, {
      HERMES_HOME: path.join(getProfilesDir(), bot.profile)
    });

    execFile('hermes', ['send', '-t', `telegram:${TELEGRAM_GROUP_ID}`, text], {
      env,
      timeout: 30000
    }, err => {
      if (err) {
        console.error(`[Telegram send error ${botId}]:`, err.message);
        return resolve(false);
      }
      return resolve(true);
    });
  });
}

function botListForScript() {
  return Object.keys(BOTS_MAP).map(botId => {
    const b = BOTS_MAP[botId];
    return {
      botId,
      name: b.name,
      handle: b.handle,
      sessionId: getSessionId(botId)
    };
  });
}

// 3. Muat riwayat chat dari SQLite profil Hermes (opsional)
function loadHermesHistory(limit = 15) {
  return new Promise(resolve => {
    const profilesDir = getProfilesDirSafe();
    if (!isHermesAvailable() || !profilesDir) return resolve([]);

    const pyScript = `
import sqlite3, json, datetime, os, sys

limit = int(sys.argv[1])
profiles_dir = sys.argv[2]
bots = json.loads(sys.argv[3])
res = []

for bot in bots:
    bot_id = bot['botId']
    name = bot['name']
    handle = bot['handle']
    session_id = bot.get('sessionId') or ''
    db_path = os.path.join(profiles_dir, bot_id, 'state.db')
    try:
        conn = sqlite3.connect(db_path, timeout=5.0)
        c = conn.cursor()
        if session_id:
            c.execute("""
                SELECT id, role, content, timestamp
                FROM messages
                WHERE session_id = ?
                  AND role IN ('user', 'assistant')
                  AND content IS NOT NULL
                  AND trim(content) != ''
                ORDER BY id DESC LIMIT ?
            """, (session_id, limit))
        else:
            c.execute("""
                SELECT id, role, content, timestamp
                FROM messages
                WHERE role IN ('user', 'assistant')
                  AND content IS NOT NULL
                  AND trim(content) != ''
                ORDER BY id DESC LIMIT ?
            """, (limit,))
        rows = c.fetchall()
        for mid, role, content, ts in rows:
            try:
                ts_str = datetime.datetime.fromtimestamp(ts).strftime('%H:%M')
            except Exception:
                ts_str = ''
            if role == 'user':
                res.append({
                    'id': f'msg_{bot_id}_{mid}',
                    'sender': 'User (Telegram)',
                    'handle': '@telegram',
                    'role': 'user',
                    'text': content,
                    'timestamp': ts_str,
                    'rawTs': ts,
                    'reactions': {'👍': 1}
                })
            else:
                res.append({
                    'id': f'msg_{bot_id}_{mid}',
                    'sender': name,
                    'handle': handle,
                    'role': 'bot',
                    'botId': bot_id,
                    'text': content,
                    'timestamp': ts_str,
                    'rawTs': ts,
                    'reactions': {'⚡': 1}
                })
        conn.close()
    except Exception:
        pass

res.sort(key=lambda x: x['rawTs'])
print(json.dumps(res[-limit:]))
`;

    execFile('python3', ['-c', pyScript, String(limit), profilesDir, JSON.stringify(botListForScript())], {
      timeout: 10000
    }, (err, stdout) => {
      if (err || !stdout) {
        if (err) console.error('[Error loading Hermes history]:', err.message);
        return resolve([]);
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch (e) {
        console.error('[Parse history error]:', e.message);
        resolve([]);
      }
    });
  });
}

// 4. Pantau pesan baru dari Telegram di state.db (opsional)
function startTelegramWatcher(onNewMessages) {
  const profilesDir = getProfilesDirSafe();
  if (!isHermesAvailable() || !profilesDir) return () => {};

  const lastSeenTimestamps = {};
  const bots = botListForScript();
  bots.forEach(b => {
    lastSeenTimestamps[b.botId] = Date.now() / 1000 - 60;
  });

  const pyPoll = `
import sqlite3, json, sys, os

profiles_dir = sys.argv[1]
bots = json.loads(sys.argv[2])
last_seen = json.loads(sys.argv[3])
new_msgs = []
latest_seen = {}

for bot in bots:
    bot_id = bot['botId']
    name = bot['name']
    handle = bot['handle']
    last_ts = last_seen.get(bot_id, 0)
    latest_seen[bot_id] = last_ts
    db_path = os.path.join(profiles_dir, bot_id, 'state.db')
    try:
        conn = sqlite3.connect(db_path, timeout=3.0)
        c = conn.cursor()
        c.execute("""
            SELECT id, role, content, timestamp
            FROM messages
            WHERE role IN ('user', 'assistant', 'tool')
              AND content IS NOT NULL
              AND trim(content) != ''
              AND timestamp > ?
            ORDER BY timestamp ASC
        """, (last_ts,))
        for mid, role, content, ts in c.fetchall():
            if ts > latest_seen[bot_id]:
                latest_seen[bot_id] = ts
            msg_role = 'user' if role == 'user' else ('tool' if role == 'tool' else 'bot')
            sender = 'User (Telegram)' if role == 'user' else name
            sender_handle = '@telegram' if role == 'user' else handle
            new_msgs.append({
                'id': f'tg_{bot_id}_{mid}',
                'botId': bot_id,
                'sender': sender,
                'handle': sender_handle,
                'role': msg_role,
                'text': content,
                'rawTs': ts
            })
        conn.close()
    except Exception:
        pass

print(json.dumps({'new_msgs': new_msgs, 'latest_seen': latest_seen}))
`;

  const pollInterval = setInterval(() => {
    execFile('python3', [
      '-c', pyPoll,
      profilesDir,
      JSON.stringify(botListForScript()),
      JSON.stringify(lastSeenTimestamps)
    ], { timeout: 6000 }, (err, stdout) => {
      if (err || !stdout) return;
      try {
        const data = JSON.parse(stdout.trim());
        if (data.latest_seen) {
          Object.assign(lastSeenTimestamps, data.latest_seen);
        }
        if (data.new_msgs && data.new_msgs.length > 0) {
          data.new_msgs.sort((a, b) => (a.rawTs || 0) - (b.rawTs || 0));
          onNewMessages(data.new_msgs);
        }
      } catch (e) {}
    });
  }, 1200);

  return () => clearInterval(pollInterval);
}

module.exports = {
  BOTS_MAP,
  TELEGRAM_GROUP_ID,
  isHermesAvailable,
  executeHermesBot,
  sendTelegramSync,
  loadHermesHistory,
  startTelegramWatcher
};
