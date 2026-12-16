(() => {
  const $ = id => document.getElementById(id);
  $('aboutLink').addEventListener('click', e => { e.preventDefault(); window.mawazo.openPage('about.html'); });   // the site's About Mawazo page
  const orb = $('orb'), panel = $('panel'), form = $('form'), idea = $('idea'), reply = $('reply'), actions = $('actions'), hint = $('hint'), micBtn = $('mic');
  const ORB = 132;
  let open = false, busy = false, lastSearch = '', awake = false, fromVoice = false, wakeTimer = null;

  // ---------- day / night: yellow and pink by day, the blue and purple of the shuffle at night ----------
  function tone() { const h = new Date().getHours(); document.body.classList.toggle('night', h < 6 || h >= 18); }
  tone(); setInterval(tone, 60000);

  // ---------- window size follows what is showing ----------
  const fit = () => requestAnimationFrame(() => window.mawazo.size(open ? ORB + panel.offsetHeight + 8 : ORB));
  function setOpen(v) { open = v; panel.hidden = !v; fit(); if (v) idea.focus(); }
  new ResizeObserver(() => open && fit()).observe(panel);

  // ---------- dragging the orb around the desktop; a click (no movement) opens the box ----------
  let drag = null;
  orb.addEventListener('pointerdown', async e => {
    if (e.button !== 0) return;
    orb.setPointerCapture(e.pointerId);
    const b = await window.mawazo.bounds();
    drag = { sx: e.screenX, sy: e.screenY, bx: b.x, by: b.y, moved: false };
  });
  orb.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.screenX - drag.sx, dy = e.screenY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true; window.mawazo.move(drag.bx + dx, drag.by + dy);
  });
  orb.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) window.mawazo.drop(); else { setOpen(!open); }
  });
  $('x').addEventListener('click', e => { e.stopPropagation(); setOpen(false); window.mawazo.hide(); });
  window.mawazo.onPop(() => { orb.classList.remove('pop'); void orb.offsetWidth; orb.classList.add('pop'); });
  orb.addEventListener('contextmenu', e => { e.preventDefault(); window.mawazo.menu(); });

  // ---------- asking ----------
  const WORDS = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3 };
  let hasOptions = false;
  // A reply with numbered directions shows each one as a button; picking one asks Mawazo for its search words.
  function say(text, options) {
    reply.textContent = ''; hasOptions = false;
    const lines = String(text || '').split('\n');
    for (const l of lines) {
      const m = options && l.match(/^\s*(\d)\.\s+(.*)$/);
      if (m) { hasOptions = true; const b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = `${m[1]}. ${m[2]}`; b.addEventListener('click', () => { fromVoice = false; ask(m[1]); }); reply.appendChild(b); }
      else if (l.trim()) {
        const p = document.createElement('p');
        l.split(/(https?:\/\/[^\s)]+)/).forEach((part, i) => {
          if (i % 2) { const a = document.createElement('a'); a.href = '#'; a.textContent = part; a.className = 'link'; a.addEventListener('click', e => { e.preventDefault(); window.mawazo.openUrl(part); }); p.appendChild(a); }
          else if (part) p.appendChild(document.createTextNode(part));
        });
        reply.appendChild(p);
      }
    }
    reply.hidden = !text; fit();
  }
  // "two", "number 2", "the second one" pick a direction by voice
  function pickFromSpeech(t) {
    if (!hasOptions) return null;
    const m = t.toLowerCase().match(/\b(?:number |option |the )?(1|2|3|one|two|three|first|second|third)\b/);
    return m ? String(WORDS[m[1]] || m[1]) : null;
  }
  // She does not speak aloud: replies are shown on screen. (She only listens, for "hey Mawazo".)
  let talking = false;
  async function ask(text) {
    if (!text || busy) return;
    busy = true; actions.hidden = true; say(''); hint.textContent = 'Thinking…';
    setOpen(true); orb.classList.add('spinning'); idea.value = text;
    const r = await window.mawazo.ask(text);
    orb.classList.remove('spinning'); busy = false; hint.textContent = '';
    if (r.error) { say(r.error); fromVoice = false; return; }
    if (r.searchOnly) {            // she picked search words: take the person to the website
      lastSearch = r.search; say(`Looking for “${r.search}”…`);
      fromVoice = false; idea.value = ''; setTimeout(() => window.mawazo.openSite(r.search), 1200); return;
    }
    say(r.reply, r.options); lastSearch = r.search || text;
    if (r.open && r.search) setTimeout(() => window.mawazo.openSite(r.search), 1500);   // the board opens by itself with the results
    if (r.shuffle) {               // blank-idea replies come with a shuffle button
      const b = document.createElement('button'); b.type = 'button'; b.className = 'opt shuffle'; b.textContent = '↻ Shuffle for a new idea';
      b.addEventListener('click', () => { fromVoice = false; ask('shuffle'); }); reply.appendChild(b);
    }
    if (r.search) { actions.hidden = false; fit(); }
    // after the directions, keep listening so the person can just say "two"
    if (fromVoice && r.options) { if (listening) wake(); } else fromVoice = false; idea.value = '';
    if (!r.options) { /* keep what they typed for follow-ups */ }
  }
  form.addEventListener('submit', e => { e.preventDefault(); fromVoice = false; ask(idea.value.trim()); });
  $('see').addEventListener('click', () => window.mawazo.openSite(lastSearch));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(false); stopListening(); } });

  // ---------- voice: always listening for "hey Mawazo", all on this computer ----------
  // Speech is cut into phrases by loudness, each phrase is turned into text by Whisper (in the main process),
  // and nothing leaves the computer.
  const TARGET = 16000;
  let ctx, stream, node, listening = false, buf = [], speaking = false, quietFor = 0, loudFor = 0, noise = 0.004, level = 0;

  function similar(a, b) { // edit distance
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    return d[m][n];
  }
  // Finds "hey Mawazo" even when Whisper hears "mao zo" or "ma wasso"; returns what was said after it, or null.
  function afterWake(text) {
    const words = text.toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) for (const n of [1, 2, 3]) {
      if (i + n > words.length) continue;
      const w = words.slice(i, i + n).join('');
      if (w.length >= 4 && similar(w, 'mawazo') <= 2 && /^m/.test(w)) return words.slice(i + n).join(' ');
    }
    return null;
  }
  function endAwake() { awake = false; clearTimeout(wakeTimer); orb.classList.remove('listening'); hint.textContent = ''; }
  function wake() {
    awake = true; fromVoice = true; window.mawazo.show(); setOpen(true); hint.textContent = 'Listening…'; orb.classList.add('listening');
    clearTimeout(wakeTimer); wakeTimer = setTimeout(() => { endAwake(); }, 9000);
  }
  async function heard(samples) {
    if (busy || talking) return;
    const text = await window.mawazo.transcribe(samples);
    if (!text || /^\[.*\]$|^\(.*\)$/.test(text)) { if (awake) hint.textContent = "Didn't catch that. Say it again."; return; }       // Whisper writes [BLANK_AUDIO] for silence
    if (!awake) {
      const rest = afterWake(text);
      if (rest === null) return;
      wake(); if (rest.length > 3) { endAwake(); fromVoice = true; ask(rest); }
    } else { endAwake(); fromVoice = true; ask(pickFromSpeech(text) || text); }
  }
  function flush() {
    const n = buf.reduce((s, b) => s + b.length, 0); buf = [];
    if (n < TARGET * 0.4) return;                                // too short to be words
    const out = new Float32Array(n); let o = 0;
    for (const b of lastBuf) { out.set(b, o); o += b.length; }
    heard(out);
  }
  let lastBuf = [];
  async function startListening() {
    if (listening) return;
    if (!(await window.mawazo.mic())) { hint.textContent = 'Allow the microphone in System Settings › Privacy'; setOpen(true); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { hint.textContent = 'No microphone found'; setOpen(true); return; }
    ctx = new AudioContext(); const src = ctx.createMediaStreamSource(stream);
    node = ctx.createScriptProcessor(4096, 1, 1); const sink = ctx.createGain(); sink.gain.value = 0;
    src.connect(node); node.connect(sink); sink.connect(ctx.destination);
    const ratio = ctx.sampleRate / TARGET;
    node.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0);
      let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const rms = Math.sqrt(s / x.length);
      level = level * .6 + rms * .4;
      if (awake) orb.style.setProperty('--lvl', Math.min(1, level * 14));
      const thr = Math.max(0.012, noise * 3.2), dt = x.length / ctx.sampleRate;
      if (rms > thr) { loudFor += dt; quietFor = 0; } else { quietFor += dt; if (!speaking) noise = noise * .95 + rms * .05; }
      if (!speaking && loudFor > 0.12) { speaking = true; buf = []; }
      if (speaking) {
        const m = Math.floor(x.length / ratio), r = new Float32Array(m);       // downsample to 16 kHz
        for (let i = 0; i < m; i++) r[i] = x[Math.floor(i * ratio)];
        buf.push(r);
        const total = buf.reduce((s2, b) => s2 + b.length, 0);
        if (quietFor > (awake ? 1.0 : 0.6) || total > TARGET * 15) { speaking = false; loudFor = 0; lastBuf = buf; flush(); }
      } else if (quietFor > 0.3) loudFor = 0;
    };
    listening = true; micBtn.classList.add('on');
  }
  function stopListening() {
    if (!listening) return;
    try { node.disconnect(); ctx.close(); stream.getTracks().forEach(t => t.stop()); } catch {}
    listening = false; speaking = false; micBtn.classList.remove('on'); endAwake();
  }
  micBtn.addEventListener('click', () => { if (!listening) startListening().then(() => listening && wake()); else if (!awake) wake(); else stopListening(); });

  // ---------- greeting, once, on the first start after install ----------
  const GREETING = "Hi, I'm Mawazo.";
  async function greet(again) {
    const g = await window.mawazo.greeting(again);
    if (!g.first) return;
    await new Promise(r => setTimeout(r, 1100));        // let her finish bouncing in
    setOpen(true); say(GREETING); orb.classList.add('spinning');
    const done = () => { orb.classList.remove('spinning'); setTimeout(() => { if (!busy && !awake) { say(''); setOpen(false); } }, 4000); };
    setTimeout(done, 3500);
  }
  greet();
  window.mawazo.onGreet(() => greet(true));

  // Start listening for the wake phrase; the first time, the small speech model downloads (about 40 MB).
  window.mawazo.onBrain((id, pct) => {
    const what = id === 'swahili' ? 'Adding Kiswahili' : 'Waking Mawazo up';
    if (pct >= 100) { hint.textContent = id === 'swahili' ? 'Kiswahili added.' : "I'm awake."; setTimeout(() => { if (!busy && !awake) hint.textContent = ''; }, 2500); return; }
    if (pct < 0) { hint.textContent = "Couldn't download. Check the internet connection."; return; }
    hint.textContent = `${what}… ${pct}%`; if (!open) setOpen(true);
  });
  window.mawazo.onProgress(n => { hint.textContent = `Learning to listen… ${n}%`; });
  (async () => {
    setOpen(false);
    const ok = await window.mawazo.asrReady();
    if (!ok) { setOpen(true); hint.textContent = 'Voice needs internet once, to download the speech model. Typing works.'; return; }
    hint.textContent = ''; await startListening();
    if (open && !busy) fit();
  })();
})();
