// Mawazo's built-in brain: her trained model file, run by llama.cpp on the Mac's own GPU. No Ollama, no account, no internet after the first download.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MODELS = {
  mawazo: {
    label: 'Mawazo',
    file: 'mawazo.gguf',
    url: process.env.MAWAZO_MODEL_URL || 'https://github.com/AdamRadhia1/Mawazo/releases/download/v1/mawazo.gguf',
    size: 386405440,
    sha256: '67f630e3e729f7ca49bc877561a7a3547398fa7f492a78b79432c49f2bdde4f7',
  },
  // Optional add-on: Kiswahili is written by Llama 3.2 (the trained Mawazo model writes poor Swahili)
  swahili: {
    label: 'Kiswahili',
    file: 'llama-3.2-3b-q4.gguf',
    url: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    size: 2019377696,   // about 2 GB; checked loosely
    sha256: null,
  },
};

let dir = null, onProgress = () => {};
const status = { mawazo: { state: 'idle', pct: 0 }, swahili: { state: 'idle', pct: 0 } };   // idle | downloading | ready | error
const engines = {};   // loaded models
let llamaP = null;

function init(modelsDir, progressCb) { dir = modelsDir; onProgress = progressCb || onProgress; fs.mkdirSync(dir, { recursive: true }); }
function filePath(id) { return (id === 'mawazo' && process.env.MAWAZO_MODEL_FILE) || path.join(dir, MODELS[id].file); }
function has(id) {
  try { const s = fs.statSync(filePath(id)); return s.size >= MODELS[id].size * (MODELS[id].sha256 ? 1 : 0.95); } catch { return false; }
}
function state(id) { return has(id) ? { state: 'ready', pct: 100 } : status[id]; }

async function download(id) {
  const m = MODELS[id];
  if (has(id) || status[id].state === 'downloading') return;
  status[id] = { state: 'downloading', pct: 0 }; onProgress(id, 0);
  const part = filePath(id) + '.part';
  try {
    const r = await fetch(m.url, { redirect: 'follow' });
    if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
    const total = Number(r.headers.get('content-length')) || m.size;
    const out = fs.createWriteStream(part); const hash = crypto.createHash('sha256');
    let got = 0, last = -1;
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      out.write(value); hash.update(value); got += value.length;
      const pct = Math.min(99, Math.floor(got / total * 100));
      if (pct !== last) { last = pct; status[id] = { state: 'downloading', pct }; onProgress(id, pct); }
    }
    await new Promise((res, rej) => { out.end(res); out.on('error', rej); });
    if (m.sha256 && hash.digest('hex') !== m.sha256) throw new Error('the download was damaged');
    fs.renameSync(part, filePath(id));
    status[id] = { state: 'ready', pct: 100 }; onProgress(id, 100);
  } catch (e) {
    try { fs.rmSync(part, { force: true }); } catch {}
    status[id] = { state: 'error', pct: 0, error: e.message }; onProgress(id, -1);
  }
}

async function engine(id) {
  if (engines[id]) return engines[id];
  const { getLlama } = await import('node-llama-cpp');
  llamaP = llamaP || getLlama();
  const llama = await llamaP;
  const model = await llama.loadModel({ modelPath: filePath(id) });
  const ctx = await model.createContext({ contextSize: 2048 });
  return (engines[id] = { llama, model, ctx });
}

// history: [{role:'user'|'assistant', content}], the last one being the new question. Returns the reply text.
async function chat(id, system, history, opts = {}) {
  const { LlamaChatSession } = await import('node-llama-cpp');
  const e = await engine(id);
  const turns = history.slice(-9);
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const last = turns.pop();
  const prior = [{ type: 'system', text: system }];
  for (const t of turns) prior.push(t.role === 'user' ? { type: 'user', text: t.content } : { type: 'model', response: [t.content] });
  const session = new LlamaChatSession({ contextSequence: e.ctx.getSequence(), systemPrompt: system });
  try {
    session.setChatHistory(prior);
    return (await session.prompt(last.content, { maxTokens: opts.maxTokens || 200, temperature: opts.temperature ?? 0.7, repeatPenalty: { penalty: 1.15, lastTokens: 64 } })).trim();
  } finally { session.dispose({ disposeSequence: true }); }
}

module.exports = { MODELS, init, has, state, download, chat, filePath };
