// Mawazo's image scanner, shared by the board and the profile page. It describes a picture in keywords entirely
// on this device (CLIP, in a background worker). Exposes window.MawazoScanner and window.MAWAZO_LABELS.
(function () {
var LABELS = ['portrait','landscape','street photography','architecture','interior design','fashion','food','flowers','botanical','animals','ocean','mountains','forest','desert','city at night','sunset','sky and clouds','snow','rain','water reflection',
    'vintage','retro','futuristic','minimalist','maximalist','cottagecore','dark academia','grunge','y2k','brutalist','art deco','art nouveau','bauhaus','baroque','surreal','abstract','psychedelic','gothic','boho','scandinavian','japanese','mid-century modern','cyberpunk','vaporwave','noir',
    'film grain','polaroid','black and white','long exposure','macro','double exposure','neon lights','soft focus','high contrast','pastel','warm light','golden hour','moody','dreamy','nostalgic','cozy','serene','dramatic','playful','melancholy','energetic','elegant','raw','whimsical',
    'oil painting','watercolor','ink drawing','pencil sketch','collage','digital art','illustration','sculpture','ceramics','textile','embroidery','woodcut print','poster design','typography','graffiti','mural','photograph','pattern','geometric shapes','texture',
    'red','orange','yellow','green','blue','purple','pink','brown','monochrome','earth tones','vibrant colors','muted colors','gold','silver',
    'music','dance','books','coffee','plants','jewelry','furniture','car','bicycle','boat','train','bridge','garden','kitchen','bedroom','cafe','market','museum','temple','ruins','lighthouse','space','planets','stars','moon','galaxy','windows','doors','stairs','shadows','mirrors','hands','eyes','crowd','children','elderly person'];
var ENGINE = "\n// Mawazo scan engine: describes a cropped picture in keywords, entirely on this device.\n// It runs in a background worker so the page never freezes, and it only runs the image half of CLIP per scan:\n// the keyword (text) side is computed once and remembered, so every later scan is a single quick pass.\nimport { AutoTokenizer, CLIPTextModelWithProjection, AutoProcessor, CLIPVisionModelWithProjection, RawImage }\n  from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3';\n\nconst MODEL = 'Xenova/clip-vit-base-patch32';\nlet processor, vision, textEmb, names = [];\n\nfunction norm(data, rows, d) {\n  const out = new Float32Array(rows * d);\n  for (let r = 0; r < rows; r++) {\n    let s = 0;\n    for (let i = 0; i < d; i++) { const v = data[r * d + i]; s += v * v; }\n    s = Math.sqrt(s) || 1;\n    for (let i = 0; i < d; i++) out[r * d + i] = data[r * d + i] / s;\n  }\n  return out;\n}\n\n// Returns the keyword embeddings when they were computed fresh (so the page can remember them), else null.\nexport async function init(labels, cached, onProgress) {\n  names = labels;\n  const opts = { dtype: 'q8', progress_callback: p => { try { onProgress && onProgress(p); } catch (e) { /* ignore */ } } };\n  let fresh = null;\n  const jobs = [(async () => {\n    processor = await AutoProcessor.from_pretrained(MODEL);\n    vision = await CLIPVisionModelWithProjection.from_pretrained(MODEL, opts);\n  })()];\n  if (cached && cached.length === labels.length * 512) textEmb = cached;\n  else jobs.push((async () => {\n    const tok = await AutoTokenizer.from_pretrained(MODEL);\n    const tm = await CLIPTextModelWithProjection.from_pretrained(MODEL, opts);\n    const inputs = await tok(labels.map(l => 'a photo of ' + l), { padding: true, truncation: true });\n    const out = await tm(inputs);\n    textEmb = norm(out.text_embeds.data, labels.length, out.text_embeds.dims[1]);\n    fresh = textEmb;\n  })());\n  await Promise.all(jobs);\n  return fresh;\n}\n\nexport async function scan(blob) {\n  const img = await RawImage.fromBlob(blob);\n  const inputs = await processor(img);\n  const out = await vision(inputs);\n  const d = out.image_embeds.dims[1];\n  const v = norm(out.image_embeds.data, 1, d);\n  const n = names.length, logits = new Float32Array(n);\n  let max = -1e9;\n  for (let i = 0; i < n; i++) {\n    let s = 0;\n    for (let j = 0; j < d; j++) s += v[j] * textEmb[i * d + j];\n    logits[i] = s * 100; // CLIP's own temperature\n    if (logits[i] > max) max = logits[i];\n  }\n  let sum = 0;\n  for (let i = 0; i < n; i++) { logits[i] = Math.exp(logits[i] - max); sum += logits[i]; }\n  return [...logits.keys()].sort((a, b) => logits[b] - logits[a]).slice(0, 3)\n    .map(i => ({ label: names[i], score: logits[i] / sum }));\n}\n\nif (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {\n  self.onmessage = async ev => {\n    const { id, type } = ev.data;\n    try {\n      const result = type === 'init'\n        ? await init(ev.data.labels, ev.data.cached, p => self.postMessage({ type: 'progress', p: { status: p.status, file: p.file, loaded: p.loaded, total: p.total } }))\n        : await scan(ev.data.blob);\n      self.postMessage({ id, result });\n    } catch (e) { self.postMessage({ id, error: String((e && e.message) || e) }); }\n  };\n}\n";
var scanner = (() => {
    let booting = null, api = null, pct = null;
    const files = {};
    function onProgress(p) {
      if (!p || p.status !== 'progress' || !p.total) return;
      files[p.file] = [p.loaded, p.total];
      let l = 0, t = 0;
      for (const k in files) { l += files[k][0]; t += files[k][1]; }
      pct = t ? Math.min(99, Math.round(l / t * 100)) : null;
    }
    // A short fingerprint of the keyword list, so saved keyword data is only used when the list hasn't changed.
    const SIG = 'mawazo-clip-labels-' + (() => { let h = 5381; for (const c of LABELS.join('|')) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); })();
    function decode(b64) {
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new Float32Array(u.buffer);
    }
    function loadCached() {
      try {
        const pre = window.MAWAZO_LABEL_EMB; // shipped with the site (label-embeddings.js): saves visitors a big download
        if (pre && pre.sig === SIG) return decode(pre.data);
        const s = JSON.parse(localStorage.getItem(SIG) || 'null');
        return s ? decode(s) : null;
      } catch (e) { return null; }
    }
    function saveCached(f) {
      try {
        const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
        let bin = '';
        for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
        localStorage.setItem(SIG, JSON.stringify(btoa(bin)));
      } catch (e) { /* storage full or blocked: it just gets recomputed next time */ }
    }
    function workerApi(w) {
      let n = 0;
      const pend = new Map();
      w.onmessage = ev => {
        const m = ev.data;
        if (m.type === 'progress') return onProgress(m.p);
        const p = pend.get(m.id); if (!p) return;
        pend.delete(m.id);
        m.error ? p.rej(new Error(m.error)) : p.res(m.result);
      };
      w.onerror = () => { pend.forEach(p => p.rej(Object.assign(new Error('worker could not start'), { noWorker: true }))); pend.clear(); };
      const call = (type, extra) => new Promise((res, rej) => { const id = ++n; pend.set(id, { res, rej }); w.postMessage(Object.assign({ id, type }, extra)); });
      return { init: (labels, cached) => call('init', { labels, cached }), scan: blob => call('scan', { blob }) };
    }
    function boot() {
      if (booting) return booting;
      booting = (async () => {
        const url = URL.createObjectURL(new Blob([ENGINE], { type: 'text/javascript' }));
        const cached = loadCached();
        let fresh;
        try {
          const a = workerApi(new Worker(url, { type: 'module' }));
          fresh = await a.init(LABELS, cached);
          api = a;
        } catch (e) {
          if (!e || !e.noWorker) throw e; // the worker ran but failed (e.g. offline): report it instead of freezing the page
          const mod = await import(url); // workers aren't available here: run the same engine on the page
          fresh = await mod.init(LABELS, cached, onProgress);
          api = { scan: b => mod.scan(b) };
        }
        if (fresh) saveCached(fresh);
        pct = null;
      })().catch(e => { booting = null; throw e; });
      return booting;
    }
    return {
      boot, sig: SIG,
      ready: () => !!api,
      percent: () => pct,
      classify: async blob => { await boot(); return (await api.scan(blob)).map(o => o.label); }
    };
  })();
window.MAWAZO_LABELS = LABELS;
window.MawazoScanner = scanner;
})();
