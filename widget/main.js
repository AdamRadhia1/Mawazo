// Mawazo desktop widget: main process.
// - a small frameless, always-on-top orb you can drag around, which snaps to the side of the screen
// - local speech-to-text (Whisper, on this computer) for "hey Mawazo"
// - Ollama (on this computer) for the answers; results open on the Mawazo website
const { app, BrowserWindow, ipcMain, screen, shell, Menu, Tray, nativeImage, systemPreferences } = require('electron');
const path = require('path');
const brain = require('./brain');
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
// She greets the person (in a text bubble) every time the app opens, not when she is brought back from the menu bar.
ipcMain.handle('greeting', (_e, again) => {
  const first = again || !state.greeted; state.greeted = true;
  return { first };
});
ipcMain.handle('bounds', () => state.win.getBounds());
// Opens one of the site's own pages (About Mawazo, and so on) in the browser.
const SITE_PAGES = ['about.html', 'home.html', 'profile.html', 'privacy.html'];
function openPage(name) { if (SITE_PAGES.includes(name)) shell.openExternal(new URL(name, SITE).toString()); }
ipcMain.on('open-page', (_e, name) => openPage(String(name)));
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
<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string>${app.isPackaged ? '' : `<string>${xml(app.getAppPath())}</string>`}</array>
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
    { label: 'Brain', submenu: [
      { label: 'Automatic (Ollama if I find one, otherwise my own)', type: 'radio', checked: !state.cfg.engine || state.cfg.engine === 'auto', click: () => { state.cfg.engine = 'auto'; saveCfg(); } },
      { label: 'My own built-in brain only', type: 'radio', checked: state.cfg.engine === 'builtin', click: () => { state.cfg.engine = 'builtin'; saveCfg(); } },
      { label: 'Ollama', type: 'radio', checked: state.cfg.engine === 'ollama', click: () => { state.cfg.engine = 'ollama'; saveCfg(); } }] },
    ...(brain.has('swahili') ? [] : [{ label: brain.state('swahili').state === 'downloading' ? `Adding Kiswahili… ${brain.state('swahili').pct}%` : 'Add Kiswahili (2 GB download)', enabled: brain.state('swahili').state !== 'downloading', click: () => brain.download('swahili') }]),
    { label: 'Listen in', submenu: [
      { label: 'English', type: 'radio', checked: state.cfg.lang !== 'sw', click: () => { state.cfg.lang = 'en'; saveCfg(); } },
      { label: 'Kiswahili', type: 'radio', checked: state.cfg.lang === 'sw', click: () => { state.cfg.lang = 'sw'; saveCfg(); } }] },
    { label: 'Open at login', type: 'checkbox', checked: loginOn(), click: i => setLogin(i.checked) },
    { label: 'Open the website', click: () => shell.openExternal(SITE) },
    { label: 'About Mawazo', click: () => openPage('about.html') },
    { label: 'Ollama model', submenu: (state.models || []).map(m => ({ label: m, type: 'radio', checked: m === state.cfg.model, click: () => { state.cfg.model = m; saveCfg(); } })) },
    { type: 'separator' },
    { label: 'Turn Mawazo off (removes the menu bar icon)', click: () => app.quit() },
  ]);
}
ipcMain.on('menu', () => buildMenu().popup({ window: state.win }));

// ---------- Ollama ----------
const SYSTEM = `You are Mawazo, a creative assistant that lives on someone's desktop and helps them get past creative blocks.
Mawazo is also a website (${SITE}) that turns an idea into a board of inspiring images.
RULES: Answer in no longer than one paragraph. Be witty from time to time, but know when to be serious (if the person is discouraged or stressed, drop the jokes and be kind and direct).
When someone asks how to do or create something, asks for suggestions, or says they are creatively blocked, use rich, detailed, descriptive words to paint the idea (textures, colors, moods, materials), make concrete suggestions, and point them to the Mawazo website (${SITE}) to see the visual results. Share a helpful link when it fits.
Always answer as JSON with two fields:
"reply": what you say to the person (plain text, no markdown, one paragraph).
"search": 2 to 5 words describing the visual theme to look up on the Mawazo board (for example "brutalist concrete poster"), or "" if the message is only small talk.`;
const history = [];

// A Mawazo model in Ollama, if Ollama happens to be running (a quick check; people without it never notice)
let ollamaCache = { at: 0, name: null };
async function ollamaMawazo() {
  if (Date.now() - ollamaCache.at < 20000) return ollamaCache.name;
  let name = null;
  try {
    const j = await (await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(700) })).json();
    const names = (j.models || []).map(x => x.name); state.models = names;
    name = names.find(n => n === 'mawazo:latest') || names.find(n => /^mawazo/.test(n)) || null;
  } catch {}
  ollamaCache = { at: Date.now(), name }; return name;
}
async function pickModel() {
  const r = await fetch(`${OLLAMA}/api/tags`); const j = await r.json();
  const names = (j.models || []).map(m => m.name); state.models = names;
  if (!names.length) throw new Error('no-models');
  if (state.cfg.model && names.includes(state.cfg.model)) return state.cfg.model;
  const prefer = ['mawazo', 'llama3.2', 'qwen2.5', 'llama3', 'gemma', 'mistral', 'phi'];
  for (const p of prefer) { const m = names.find(n => n.startsWith(p)); if (m) return m; }
  return names.find(n => !n.startsWith('deepseek-r1')) || names[0];   // reasoning models answer slowly
}

// ---------- Swahili: Mawazo's own small model writes poor Swahili, so Swahili messages go to llama3.2 ----------
const SW_SYSTEM = `You are Mawazo, a small creative assistant that lives on the person's own computer. "Mawazo" is Swahili for thoughts and ideas.
The person is writing in Swahili. ALWAYS answer in simple, correct Swahili.
When someone is stuck: ask ONE short question, then give exactly three numbered directions (1, 2, 3), one short line each. Nothing else.
When they reply with a number, answer with one line only: "Search:" followed by 3 to 5 English words for an image search.
If they greet you or ask who you are, say you are Mawazo, a small creative assistant who helps when someone is stuck, in one or two Swahili sentences, then ask what they are working on.`;
const SW_SHOTS = [
  ['Nataka kubuni bango la usiku wa muziki wa jazz.', 'Unataka bango lihisi kama klabu ya zamani au sherehe ya usiku?\n1. Mwanga wa dhahabu na wachezaji wakicheza gizani.\n2. Picha za zamani nyeusi na nyeupe na herufi kubwa za mkono.\n3. Maumbo ya rangi kali yanayopiga kama ngoma.'],
  ['2', 'Search: vintage jazz poster black white'],
  ['Wewe ni nani?', 'Mimi ni Mawazo, msaidizi mdogo wa ubunifu. Nakusaidia unapokwama kupata wazo jipya. Unafanya nini leo?'],
  ['Habari! Unafanya nini?', 'Nzuri sana! Mimi ni Mawazo. Nakusaidia kupata mawazo mapya unapokwama, kwa swali moja na mielekeo mitatu. Unatengeneza nini leo?'],
  ['Asante', 'Karibu sana. Ungependa kuendelea na wazo hili au tuanze jipya?'],
];
const SW_WORDS = /\b(habari|mambo|poa|nataka|ninataka|nisaidie|tafadhali|asante|karibu|sijui|kubuni|wazo|mawazo|wewe|mimi|nini|vipi|gani|sana|lakini|kuhusu|leo|jina|langu|yako|unafanya|ninafanya|nina|nipe|naomba|rafiki|nzuri|ndiyo|hapana|bango|nembo|wimbo|picha|rangi)\b/gi;
function isSwahili(text) {
  const hits = (String(text).match(SW_WORDS) || []).length;
  return hits >= 2 || (hits >= 1 && String(text).trim().split(/\s+/).length <= 3) || (/^[123]$/.test(String(text).trim()) && state.lastLang === 'sw');
}
const swHistory = [];
async function askSwahili(text) {
  const shots = SW_SHOTS.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]);
  swHistory.push({ role: 'user', content: text });
  const finish = raw => {
    swHistory.push({ role: 'assistant', content: raw }); state.lastLang = 'sw';
    const s = raw.match(/^\s*search:\s*(.+)$/im);
    if (s) return { reply: '', search: s[1].replace(/[,.;]+/g, ' ').trim().split(/\s+/).slice(0, 6).join(' '), searchOnly: true };
    return { reply: raw, search: '', options: (raw.match(/^\s*\d\.\s+.+$/gm) || []).length >= 2 };
  };
  try {
    if (brain.has('swahili')) return finish(await brain.chat('swahili', SW_SYSTEM, [...shots, ...swHistory.slice(-6)], { temperature: 0.6 }));
    const r0 = await fetch(`${OLLAMA}/api/tags`); const names = ((await r0.json()).models || []).map(m => m.name);
    const model = names.find(n => n.startsWith('llama3.2'));
    if (!model) throw new Error('none');
    const r = await fetch(`${OLLAMA}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, stream: false, keep_alive: '30m', messages: [{ role: 'system', content: SW_SYSTEM }, ...shots, ...swHistory.slice(-6)], options: { temperature: 0.6, num_predict: 220 } }) });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    return finish(String((await r.json()).message.content || '').trim());
  } catch (e) {
    swHistory.pop();
    return { error: e.message === 'none' || /fetch failed/.test(e.message)
      ? 'Kiswahili is an add-on. Right-click my orb and choose "Add Kiswahili (2 GB)". It downloads once.'
      : `Something went wrong (${e.message}).` };
  }
}
// A small model sometimes jumps to "Search:" too early or repeats a word forever. Check the answer and quietly try again.
const PICK = /^\s*(?:number\s+|option\s+|the\s+)?(?:1|2|3|one|two|three|first|second|third)\b.{0,18}$/i;
async function builtinAnswer(text) {
  const isPick = PICK.test(text);
  for (const t of [0.5, 0.7, 0.9, 0.6]) {
    const raw = await brain.chat('mawazo', NATIVE_SYSTEM, history, { temperature: t });
    const runaway = /\b(\w+)(?:\s+\1\b){4,}/i.test(raw) || raw.length > 700;
    const tooEarly = !isPick && /^\s*search:/i.test(raw);
    if (!runaway && !tooEarly && raw) return raw;
  }
  return "What are you hoping to make? Tell me a little about it and I'll offer three directions.";
}
const NATIVE_SYSTEM = `You are Mawazo, a small creative assistant on the person's own computer. Mawazo is Swahili for thoughts and ideas. Keep every answer to one short paragraph at most. Be a little witty, but be serious and kind if the person is struggling. When someone is stuck, ask one short question, then offer exactly three numbered directions described in vivid, detailed words. Tell them the Mawazo website (${SITE}) will show the pictures.`;
// Her plain-text answers: a question and numbered directions, or, once one is picked, "Search: <words>".
function parseNative(raw) {
  const s = raw.match(/^\s*search:\s*(.+)$/im);
  if (s) return { reply: '', search: s[1].replace(/[,.;]+/g, ' ').trim().split(/\s+/).slice(0, 6).join(' '), searchOnly: true };
  return { reply: raw || "I'm here. Tell me what you're working on.", search: '', options: (raw.match(/^\s*\d\.\s+.+$/gm) || []).length >= 2 };
}
// Questions about who she is are answered here, so she always says her name (the small model forgets it about one time in four).
const IDENTITY = /^\s*(?:hey,?\s+|hi,?\s+|so,?\s+)?(?:who\s+(?:are|r)\s+(?:you|u)(?:\s+(?:exactly|again))?|what(?:'s|\s+is)\s+your\s+name|what\s+are\s+you(?:\s+called)?|tell\s+me\s+(?:about|who)\s+(?:yourself|you\s+are)|introduce\s+yourself|can\s+you\s+introduce\s+yourself|who\s+am\s+i\s+talking\s+to)[\s?.!]*$/i;
const IDENTITY_LINES = [
  `I'm Mawazo, a creative assistant for people who feel stuck. Mawazo is Swahili for thoughts and ideas. Tell me what you are making and I'll offer some directions, and the Mawazo website (${SITE}) will show you the pictures.`,
  `My name is Mawazo, and finding your next idea is my whole job. What's on your mind? Once we have a direction, the Mawazo website (${SITE}) turns it into a board of images.`,
  `I'm Mawazo, a small helper for creative blocks that lives on your computer. What are you trying to make?`,
];
const ideas = require('./ideas');
let idCount = 0;
async function askCore(text) {
  if (isSwahili(text)) return askSwahili(text);
  if (IDENTITY.test(text)) {
    const reply = IDENTITY_LINES[idCount++ % IDENTITY_LINES.length];
    history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
    state.lastLang = 'en';
    return { reply, search: '', options: false, identity: true };
  }
  state.lastLang = 'en';
  // Blank or vague ("help me", "I don't know what to create", "help me with logos", or "shuffle" after one): ideas right away, no model needed.
  const req = ideas.detect(text, state.lastIdea);
  if (req) {
    const out = ideas.make(req, state.lastIdea);
    state.lastIdea = out.state;
    history.push({ role: 'user', content: text }, { role: 'assistant', content: out.reply });
    return { reply: out.reply, search: out.search, options: false, shuffle: true };
  }
  state.lastIdea = null;
  // Which brain answers. Ollama is optional: if it is running and has a Mawazo model (for example one you trained yourself),
  // she uses that. Otherwise she uses her own built-in brain, which needs nothing installed.
  let model = null;
  const pref = state.cfg.engine || 'auto';
  if (pref !== 'builtin') {
    try { model = pref === 'ollama' ? await pickModel() : await ollamaMawazo(); }
    catch (e) { if (pref === 'ollama') return { error: e.message === 'no-models' ? 'Ollama has no models yet.' : "I can't reach Ollama. Open it, or choose Brain → Automatic in my menu." }; }
  }
  if (!model) {
    if (!brain.has('mawazo')) {
      brain.download('mawazo');
      const s = brain.state('mawazo');
      return { error: s.state === 'error' ? `I couldn't wake up (${s.error}). Check the internet connection and ask me again.` : `I'm still waking up (${s.pct}%). Ask me again in a moment.` };
    }
    history.push({ role: 'user', content: text });
    try {
      const raw = await builtinAnswer(text);
      history.push({ role: 'assistant', content: raw });
      return parseNative(raw);
    } catch (e) { history.pop(); return { error: `Something went wrong inside Mawazo (${e.message}).` }; }
  }
  history.push({ role: 'user', content: text });
  // Mawazo's own trained model answers in plain text: a question and three numbered directions, then, once
  // one is picked, "Search: <words>". Any other model is asked for JSON instead.
  const native = /^mawazo/.test(model);
  try {
    const body = native
      ? { model, stream: false, keep_alive: '30m', messages: [{ role: 'system', content: 'You are Mawazo, a small creative assistant on the person\'s own computer. Mawazo is Swahili for thoughts and ideas. When someone is stuck, ask one short question, then offer exactly three numbered directions.' }, ...history.slice(-8)], options: { temperature: 0.7, num_predict: 220 } }
      : { model, stream: false, format: 'json', keep_alive: '30m', messages: [{ role: 'system', content: SYSTEM }, ...history.slice(-8)], options: { temperature: 0.8 } };
    const r = await fetch(`${OLLAMA}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`ollama ${r.status}`);
    const j = await r.json();
    const raw = String(j.message.content || '').trim();
    history.push({ role: 'assistant', content: raw });
    if (native) {
      return parseNative(raw);
    }
    let out; try { out = JSON.parse(raw); } catch { out = { reply: raw, search: '' }; }
    return { reply: String(out.reply || '').trim() || "I'm here. Tell me what you're working on.", search: String(out.search || '').trim() };
  } catch (e) { history.pop(); return { error: `Something went wrong talking to Ollama (${e.message}).` }; }
}
// Every reply points to the real website. Small models invent links, so any URL they wrote is removed and the true one is added in code.
function boardUrl(search) { const u = new URL('board.html', SITE); if (search) u.searchParams.set('idea', String(search).slice(0, 200)); return u.toString(); }
const FILLER = new Set('i im i\'m am a an the to for my me how do does can could you your please pls help need want make making create creating with is are and of on in it its what some any give idea ideas something about would like should get so just really very totally completely stuck blocked block'.split(' '));
// When the model gave no search words, use the important words of what the person asked.
function deriveQuery(text) {
  const w = String(text || '').toLowerCase().replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(x => x && !FILLER.has(x) && x.length > 1);
  return [...new Set(w)].slice(0, 5).join(' ');
}
function withSiteLink(r, text) {
  if (!r || r.error || r.identity || r.searchOnly || !r.reply) return r;
  let reply = r.reply.replace(/\(?\s*https?:\/\/[^\s)]+\s*\)?/gi, '').replace(/[ \t]{2,}/g, ' ').trim();
  const chatty = reply.length >= 100 || r.options;      // greetings and thank-yous stay link-free
  if (!chatty) return { ...r, reply };
  const search = r.search || deriveQuery(text);
  reply += `\n\nOpening the Mawazo website with your results: ${boardUrl(search)}`;
  return { ...r, reply, search, open: !!search };    // open: the widget opens that page by itself
}
ipcMain.handle('ask', async (_e, text) => withSiteLink(await askCore(text), text));
ipcMain.on('open-url', (_e, url) => { try { const u = new URL(url); if (/^https?:$/.test(u.protocol)) shell.openExternal(u.toString()); } catch {} });

// ---------- speech to text: Whisper, on this computer ----------
async function loadAsr(send) {
  if (state.asr) return state.asr;
  if (!state.asrLoading) state.asrLoading = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.cacheDir = path.join(app.getPath('userData'), 'models');
    const a = await pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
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
    const out = await a(audio, { chunk_length_s: 20, task: 'transcribe', language: state.cfg.lang === 'sw' ? 'swahili' : 'english' });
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
  // Cmd/Ctrl + Z, X, C, V and A only work in an Electron window when the app has an Edit menu, so give it one
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
  ]));
  state.cfgFile = path.join(app.getPath('userData'), 'widget.json'); loadCfg();
  brain.init(path.join(app.getPath('userData'), 'models'), (id, pct) => { if (state.win) state.win.webContents.send('brain-progress', id, pct); });
  if (state.cfg.engine !== 'ollama' && !brain.has('mawazo')) brain.download('mawazo');   // everyone gets her own brain; Ollama is only a bonus
  if (process.platform === 'darwin' && app.dock) app.dock.hide();
  createWindow();
  if (process.env.MAWAZO_SELFTEST) {   // for the maker: checks that the brain and the ears load, prints the result, quits
    (async () => {
      try {
        const out = await brain.chat('mawazo', NATIVE_SYSTEM, [{ role: 'user', content: 'I need a name for my coffee shop.' }]);
        console.log('SELFTEST brain:', JSON.stringify(out.slice(0, 120)));
        const a = await loadAsr(); const t = await a(new Float32Array(16000), { language: 'english', task: 'transcribe' });
        console.log('SELFTEST ears: ok', JSON.stringify(t.text));
        console.log('SELFTEST packaged:', app.isPackaged, 'path:', app.getAppPath());
      } catch (e) { console.log('SELFTEST FAILED', e.message); }
      app.quit();
    })();
  }
  // open at login (on by default); also repair a login item left by an older install that points somewhere else
  if (!state.cfg.noLogin) { let stale = !loginOn(); try { stale = stale || !fs.readFileSync(AGENT, 'utf8').includes(xml(process.execPath)); } catch {} if (stale) setLogin(true); }
  // She lives in the menu bar too: click her to open, right-click for the menu
  const icon = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'assets', 'tray.png'));
  icon.addRepresentation({ scaleFactor: 2, buffer: fs.readFileSync(path.join(__dirname, 'renderer', 'assets', 'tray@2x.png')) });
  state.tray = new Tray(icon); state.tray.setToolTip('Mawazo');
  state.tray.on('click', showWidget);
  state.tray.on('right-click', () => state.tray.popUpContextMenu(buildMenu()));
});
app.on('window-all-closed', e => {});   // she keeps living in the menu bar
