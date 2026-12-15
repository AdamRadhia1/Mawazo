// Mawazo desktop widget: main process.
// - a small frameless, always-on-top orb you can drag around, which snaps to the side of the screen
// - local speech-to-text (Whisper, on this computer) for "hey Mawazo"
// - Ollama (on this computer) for the answers; results open on the Mawazo website
const { app, BrowserWindow, ipcMain, screen, shell, Menu, Tray, nativeImage, systemPreferences } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = process.env.MAWAZO_SITE || 'https://adamradhia1.github.io/Mawazo/';
const OLLAMA = process.env.OLLAMA_HOST ? `http://${process.env.OLLAMA_HOST.replace(/^https?:\/\//, '')}` : 'http://127.0.0.1:11434';
const ORB = 132;            // window size when only the orb shows (orb 96 + room for the glow)
const PANEL_W = 340;
const state = { win: null, tray: null, cfgFile: null, cfg: {}, asr: null, asrLoading: null };

// ---------- settings (position, chosen model) ----------
function loadCfg() { try { state.cfg = JSON.parse(fs.readFileSync(state.cfgFile, 'utf8')); } catch { state.cfg = {}; } }
function saveCfg() { try { fs.writeFileSync(state.cfgFile, JSON.stringify(state.cfg)); } catch {} }

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const p = state.cfg.pos || { x: wa.x + wa.width - ORB - 8, y: wa.y + Math.round(wa.height * 0.35) };
  const win = new BrowserWindow({
    width: ORB, height: ORB, x: p.x, y: p.y,
    frame: false, transparent: true, hasShadow: false, resizable: false, movable: true,
    alwaysOnTop: true, skipTaskbar: true, fullscreenable: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => bounceIn());
  state.win = win;
}

// She bounces in from the side of the screen she lives on.
function easeOutBounce(t) { const n = 7.5625, d = 2.75; if (t < 1/d) return n*t*t; if (t < 2/d) return n*(t -= 1.5/d)*t + .75; if (t < 2.5/d) return n*(t -= 2.25/d)*t + .9375; return n*(t -= 2.625/d)*t + .984375; }
function bounceIn() {
  const win = state.win; if (!win) return;
  clearInterval(state.bounce);
  const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea;
  const toLeft = b.x + b.width / 2 < wa.x + wa.width / 2;
  const from = toLeft ? wa.x - b.width : wa.x + wa.width, to = b.x, t0 = Date.now(), D = 1000;
  win.setBounds({ ...b, x: from }); win.showInactive(); win.webContents.send('pop');
  state.bounce = setInterval(() => {
    const t = Math.min(1, (Date.now() - t0) / D);
    win.setBounds({ ...win.getBounds(), x: Math.round(from + (to - from) * easeOutBounce(t)) });
    if (t >= 1) clearInterval(state.bounce);
  }, 16);
}
function showWidget() { if (!state.win) return; if (state.win.isVisible()) state.win.showInactive(); else bounceIn(); }
function hideWidget() { if (state.win) state.win.hide(); }
ipcMain.on('hide', hideWidget);
ipcMain.on('show', showWidget);

// Grow downward from the orb for the typing box and the answer; keep the whole window on screen.
function sizeWindow(h) {
  const win = state.win; if (!win) return;
  const [x, y] = win.getPosition();
  const wa = screen.getDisplayMatching(win.getBounds()).workArea;
  const w = h > ORB ? PANEL_W : ORB;
  const left = x + ORB / 2 > wa.x + wa.width / 2;            // on the right half: grow leftward, orb stays at the right
  const nx = left ? x + ORB - w : x;
  let ny = y; if (ny + h > wa.y + wa.height) ny = wa.y + wa.height - h;
  win.setBounds({ x: Math.max(wa.x, nx), y: Math.max(wa.y, ny), width: w, height: h }, true);
}
ipcMain.on('size', (_e, h) => sizeWindow(Math.max(ORB, Math.min(560, Math.round(h)))));
ipcMain.on('anchor', (_e, side) => state.side = side);

// Dragging is done by the page (it sends where the window should go); on release it snaps to the nearest side.
ipcMain.on('move', (_e, x, y) => { if (state.win) state.win.setPosition(Math.round(x), Math.round(y)); });
ipcMain.on('drop', () => {
  const win = state.win; if (!win) return;
  const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea;
  const toLeft = b.x + b.width / 2 < wa.x + wa.width / 2;
  const nx = toLeft ? wa.x + 8 : wa.x + wa.width - b.width - 8;
  const ny = Math.min(Math.max(b.y, wa.y + 8), wa.y + wa.height - b.height - 8);
  win.setBounds({ x: nx, y: ny, width: b.width, height: b.height }, true);
  state.cfg.pos = { x: nx, y: ny }; saveCfg();
  win.webContents.send('side', toLeft ? 'left' : 'right');
});
// She greets the person every time the app opens (not when she is brought back from the menu bar).
// Plays renderer/assets/greeting.(mp3|wav|m4a|ogg) if present.
ipcMain.handle('greeting', (_e, again) => {
  const first = again || !state.greeted; state.greeted = true;
  const dir = path.join(__dirname, 'renderer', 'assets');
  const f = ['mp3', 'wav', 'm4a', 'ogg'].map(e => `greeting.${e}`).find(n => fs.existsSync(path.join(dir, n)));
  return { first, file: f ? `assets/${f}` : null };
});
ipcMain.handle('bounds', () => state.win.getBounds());
ipcMain.on('open-site', (_e, query) => {
  const u = new URL('board.html', SITE);
  if (query) u.searchParams.set('idea', String(query).slice(0, 200));
  shell.openExternal(u.toString());
});
// Open at login: a LaunchAgent, so she is in the menu bar whenever the Mac is on. On by default, off from her menu.
const AGENT = path.join(require('os').homedir(), 'Library', 'LaunchAgents', 'com.mawazo.widget.plist');
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function loginOn() { return fs.existsSync(AGENT); }
function setLogin(on) {
  try {
    if (!on) { fs.rmSync(AGENT, { force: true }); state.cfg.noLogin = true; saveCfg(); return; }
    fs.mkdirSync(path.dirname(AGENT), { recursive: true });
    fs.writeFileSync(AGENT, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.mawazo.widget</string>
<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>${xml(app.getAppPath())}</string></array>
<key>RunAtLoad</key><true/>
</dict></plist>
`);
    state.cfg.noLogin = false; saveCfg();
  } catch {}
}
function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Open Mawazo', click: showWidget },
    { label: 'Hide Mawazo', click: hideWidget },
    { label: 'Open at login', type: 'checkbox', checked: loginOn(), click: i => setLogin(i.checked) },
    { label: 'Open the website', click: () => shell.openExternal(SITE) },
    { label: 'Ollama model', submenu: (state.models || []).map(m => ({ label: m, type: 'radio', checked: m === state.cfg.model, click: () => { state.cfg.model = m; saveCfg(); } })) },
    { type: 'separator' },
    { label: 'Turn Mawazo off (removes the menu bar icon)', click: () => app.quit() },
  ]);
}
ipcMain.on('menu', () => buildMenu().popup({ window: state.win }));

// ---------- Ollama ----------
const SYSTEM = `You are Mawazo, a creative assistant that lives on someone's desktop and helps them get past creative blocks.
Mawazo is also a website that turns an idea into a board of inspiring images.
Reply in a warm, short, concrete way (at most 3 sentences). Offer one or two specific directions, never a long list.
Always answer as JSON with two fields:
"reply": what you say to the person (plain text, no markdown).
"search": 2 to 5 words describing the visual theme to look up on the Mawazo board (for example "brutalist concrete poster"), or "" if the message is only small talk.`;
const history = [];

async function pickModel() {
  const r = await fetch(`${OLLAMA}/api/tags`); const j = await r.json();
  const names = (j.models || []).map(m => m.name); state.models = names;
  if (!names.length) throw new Error('no-models');
  if (state.cfg.model && names.includes(state.cfg.model)) return state.cfg.model;
  const prefer = ['mawazo', 'llama3.2', 'qwen2.5', 'llama3', 'gemma', 'mistral', 'phi'];
  for (const p of prefer) { const m = names.find(n => n.startsWith(p)); if (m) return m; }
  return names.find(n => !n.startsWith('deepseek-r1')) || names[0];   // reasoning models answer slowly
}
ipcMain.handle('ask', async (_e, text) => {
  let model;
  try { model = await pickModel(); }
  catch (e) { return { error: e.message === 'no-models' ? 'Ollama has no models yet. In Terminal run: ollama pull llama3.2' : "I can't reach Ollama. Open the Ollama app, then ask me again." }; }
  history.push({ role: 'user', content: text });
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, stream: false, format: 'json', keep_alive: '30m',
        messages: [{ role: 'system', content: SYSTEM }, ...history.slice(-8)], options: { temperature: 0.8 } }),
    });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    const j = await r.json();
    let out; try { out = JSON.parse(j.message.content); } catch { out = { reply: String(j.message.content || '').trim(), search: '' }; }
    const reply = String(out.reply || '').trim() || "I'm here. Tell me what you're working on.";
    const search = String(out.search || '').trim();
    history.push({ role: 'assistant', content: reply });
    return { reply, search };
  } catch (e) { history.pop(); return { error: `Something went wrong talking to Ollama (${e.message}).` }; }
});

// ---------- speech to text: Whisper, on this computer ----------
async function loadAsr(send) {
  if (state.asr) return state.asr;
  if (!state.asrLoading) state.asrLoading = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.cacheDir = path.join(app.getPath('userData'), 'models');
    const a = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
      dtype: 'q8', progress_callback: p => { if (p.status === 'progress' && send) send(Math.round(p.progress || 0)); } });
    state.asr = a; return a;
  })().catch(e => { state.asrLoading = null; throw e; });
  return state.asrLoading;
}
ipcMain.handle('asr-ready', async () => {
  try { await loadAsr(n => state.win && state.win.webContents.send('asr-progress', n)); return true; } catch { return false; }
});
ipcMain.handle('transcribe', async (_e, buf) => {
  try {
    const a = await loadAsr();
    const audio = new Float32Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf);
    const out = await a(audio, { chunk_length_s: 20 });
    return String(out.text || '').trim();
  } catch { return ''; }
});
ipcMain.handle('mic', async () => {
  if (process.platform !== 'darwin') return true;
  const s = systemPreferences.getMediaAccessStatus('microphone');
  if (s === 'granted') return true;
  if (s === 'not-determined') return systemPreferences.askForMediaAccess('microphone');
  return false;
});

// ---------- app ----------
if (!app.requestSingleInstanceLock()) app.quit();
// Opening her again while she is already in the menu bar brings her back, with her hello.
app.on('second-instance', () => { showWidget(); if (state.win) state.win.webContents.send('greet'); });
app.whenReady().then(() => {
  state.cfgFile = path.join(app.getPath('userData'), 'widget.json'); loadCfg();
  if (process.platform === 'darwin' && app.dock) app.dock.hide();
  createWindow();
  if (!state.cfg.noLogin && !loginOn()) setLogin(true);
  // She lives in the menu bar too: click her to open, right-click for the menu
  const icon = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'assets', 'tray.png'));
  icon.addRepresentation({ scaleFactor: 2, buffer: fs.readFileSync(path.join(__dirname, 'renderer', 'assets', 'tray@2x.png')) });
  state.tray = new Tray(icon); state.tray.setToolTip('Mawazo');
  state.tray.on('click', showWidget);
  state.tray.on('right-click', () => state.tray.popUpContextMenu(buildMenu()));
});
app.on('window-all-closed', e => {});   // she keeps living in the menu bar
