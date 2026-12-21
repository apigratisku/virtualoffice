'use strict';

/**
 * Klien LLM minimal untuk API yang kompatibel dengan OpenAI
 * (`POST {baseUrl}/chat/completions`).
 *
 * Cocok untuk OpenAI, OpenRouter, DeepSeek, Groq, Together, Ollama, LM Studio,
 * vLLM, dan provider lain yang menyediakan endpoint OpenAI-compatible.
 */

function normalizeChatUrl(baseUrl) {
  const raw = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!raw) {
    throw new Error('Base URL belum diatur.');
  }
  if (!/^https?:\/\//i.test(raw)) {
    throw new Error('Base URL harus diawali http:// atau https://.');
  }
  if (/\/chat\/completions$/i.test(raw)) return raw;
  return `${raw}/chat/completions`;
}

function extractContent(data) {
  const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
  if (!choice) return '';
  const message = choice.message || {};
  const content = message.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map(part => {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        if (part && typeof part.content === 'string') return part.content;
        return '';
      })
      .join('')
      .trim();
  }
  if (typeof choice.text === 'string') return choice.text.trim();
  return '';
}

function extractErrorMessage(data, status) {
  if (data) {
    if (typeof data.error === 'string') return data.error;
    if (data.error && typeof data.error.message === 'string') return data.error.message;
    if (typeof data.message === 'string') return data.message;
  }
  return `HTTP ${status}`;
}

/**
 * @param {object} opts
 * @param {string} opts.baseUrl
 * @param {string} opts.apiKey
 * @param {string} opts.model
 * @param {Array<{role:string, content:string}>} opts.messages
 * @param {number} [opts.temperature]
 * @param {number} [opts.maxTokens]
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{text:string, model:string, usage:object|null, latencyMs:number, raw:object}>}
 */
async function chatCompletion(opts) {
  const {
    baseUrl,
    apiKey,
    model,
    messages,
    temperature = 0.4,
    maxTokens = 1200,
    timeoutMs = 120000
  } = opts || {};

  if (!apiKey) throw new Error('API Key belum diatur.');
  if (!model) throw new Error('Model belum diatur.');
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('Pesan tidak boleh kosong.');
  }
  if (typeof fetch !== 'function') {
    throw new Error('Node.js ini tidak memiliki fetch global. Gunakan Node.js 18 atau lebih baru.');
  }

  const url = normalizeChatUrl(baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens
      }),
      signal: controller.signal
    });
  } catch (err) {
    clearTimeout(timer);
    if (err && err.name === 'AbortError') {
      throw new Error(`Request ke API timeout setelah ${Math.round(timeoutMs / 1000)} detik.`);
    }
    throw new Error(`Tidak dapat terhubung ke API: ${err && err.message ? err.message : 'network error'}`);
  }

  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Date.now() - startedAt;

  if (!res.ok) {
    let msg = extractErrorMessage(data, res.status);
    if (typeof msg !== 'string') msg = String(msg);
    if (msg.length > 400) msg = `${msg.slice(0, 400)}…`;
    throw new Error(`API error (HTTP ${res.status}): ${msg}`);
  }

  const text = extractContent(data);
  if (!text) {
    throw new Error('API mengembalikan respons kosong (tidak ada choices[0].message.content).');
  }

  return {
    text,
    model: (data && data.model) || model,
    usage: data && data.usage ? data.usage : null,
    latencyMs,
    raw: data
  };
}

function buildBotSystemPrompt(bot) {
  const lines = [
    `Kamu adalah ${bot.name} (${bot.handle}), ${bot.role} di kantor virtual 3D.`,
    bot.department ? `Divisi/tanggung jawab: ${bot.department}.` : '',
    'Jawab dalam bahasa yang dipakai user (default Bahasa Indonesia), ringkas, jelas, dan langsung bisa dikerjakan.',
    'Tetap berperan sebagai staf kantor tersebut; jangan menyebut dirimu sebagai model AI umum.',
    'Jika diminta melakukan sesuatu yang butuh akses sistem yang tidak kamu punya, jelaskan langkah atau data yang diperlukan dengan jujur.'
  ];
  return lines.filter(Boolean).join('\n');
}

function runBotCompletion(bot, prompt, config, options = {}) {
  return chatCompletion({
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model,
    messages: [
      { role: 'system', content: buildBotSystemPrompt(bot) },
      { role: 'user', content: prompt }
    ],
    temperature: options.temperature !== undefined ? options.temperature : 0.4,
    maxTokens: options.maxTokens || 1200,
    timeoutMs: options.timeoutMs || 120000
  });
}

function testConnection(config) {
  return chatCompletion({
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model,
    messages: [
      { role: 'system', content: 'You are a connection test. Reply with exactly: OK' },
      { role: 'user', content: 'ping' }
    ],
    temperature: 0,
    maxTokens: 8,
    timeoutMs: 30000
  });
}

module.exports = {
  normalizeChatUrl,
  chatCompletion,
  buildBotSystemPrompt,
  runBotCompletion,
  testConnection
};
