// Shared by the board: reads and writes the "wazo" folders that the profile page keeps in this browser.
// Everything lives in localStorage under the same key the profile uses, so saving an idea needs no account.
(function () {
  const KEY = 'mawazo-profile', MAX_PER_WAZO = 200;
  let memo = null;
  function load() {
    if (memo) return memo;
    let o = {};
    try { o = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { o = {}; }
    if (!Array.isArray(o.wazo)) o.wazo = ['', '', '', ''];
    while (o.wazo.length < 4) o.wazo.push('');
    if (!o.saved || typeof o.saved !== 'object') o.saved = {};
    if (!o.deleted || typeof o.deleted !== 'object') o.deleted = {};
    return (memo = o);
  }
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(memo)); return true; } catch (e) { return false; }
  }
  addEventListener('storage', e => { if (e.key === KEY) memo = null; });
  addEventListener('pageshow', () => { memo = null; });
  const items = id => (load().saved[id] || []);
  // Photos a person added to a wazo are kept on this device (IndexedDB, the same store the profile page uses).
  const idb = () => new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no indexedDB'));
    const r = indexedDB.open('mawazo-profile', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('imgs');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const blobOp = (mode, fn) => idb().then(d => new Promise((res, rej) => {
    const t = d.transaction('imgs', mode), req = fn(t.objectStore('imgs'));
    t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
  }));

  window.MawazoWazo = {
    // wazos that have been started: they have a name or at least one saved idea
    list() {
      const o = load(), out = [];
      o.wazo.forEach((name, id) => {
        if (o.deleted[id]) return;
        const it = items(id), n = (name || '').trim();
        if (n || it.length) out.push({ id, name: n || 'Untitled wazo', count: it.length, thumb: (it.find(i => !i.own) || {}).src || '' });
      });
      return out;
    },
    last() { // the folder the "+" saves to by default
      const l = this.list(), o = load();
      return l.find(w => w.id === o.lastWazo) || l[0] || null;
    },
    get(id) { // what is saved in one wazo, newest first
      const o = load(), n = (o.wazo[id] || '').trim();
      return o.deleted[id] ? null : { id, name: n || 'Untitled wazo', items: items(id).slice() };
    },
    blob(key) { return blobOp('readonly', s => s.get(key)).catch(() => null); },
    putBlob(key, blob) { return blobOp('readwrite', s => s.put(blob, key)); },
    addOwn(id, key) { // a photo the person uploaded into this wazo from their computer
      const o = load(), list = items(id);
      if (list.length >= MAX_PER_WAZO) return 'full';
      o.saved[id] = [{ src: 'idb:' + key, alt: 'My photo', href: '', credit: 'You', own: true, key }].concat(list);
      o.lastWazo = id;
      return write() ? 'added' : 'error';
    },
    sharedOf(key) { return (load().sharedPath || {})[key] || null; },
    isPublic(id) { return !!(load().pub || {})[id]; },
    setShared(key, id, path) { const o = load(); o.sharedPath = o.sharedPath || {}; o.sharedPath[key] = { path, wid: id }; return write(); },
    remove(id, src) {
      const o = load(), gone = items(id).find(i => i.src === src);
      o.saved[id] = items(id).filter(i => i.src !== src);
      const ok = write();
      if (gone && gone.own) this.dropOwn(gone.key);   // a photo of your own is deleted for good, and unshared if it was shared
      return ok;
    },
    dropOwn(key) {
      blobOp('readwrite', s => s.delete(key)).catch(() => {});
      const rec = (load().sharedPath || {})[key];
      if (rec && rec.path && window.MawazoShare) {
        MawazoShare.unshare(rec.path).then(ok => { if (ok) { const o = load(); if (o.sharedPath) { delete o.sharedPath[key]; write(); } } });
      }
    },
    has(id, src) { return items(id).some(i => i.src === src); },
    add(id, d) {
      const o = load(), list = items(id);
      if (list.some(i => i.src === d.src)) { o.lastWazo = id; write(); return 'dup'; }
      if (list.length >= MAX_PER_WAZO) return 'full';
      o.saved[id] = [{ src: d.src, alt: d.alt || '', href: d.href || '', credit: d.credit || '' }].concat(list);
      o.lastWazo = id;
      return write() ? 'added' : 'error';
    },
    create(name) { // uses the first empty "Name Wazo" slot, otherwise adds a new one; no name given -> "Wazo N"
      const o = load();
      let id = o.wazo.findIndex((n, k) => !o.deleted[k] && !(n || '').trim() && !items(k).length);
      if (id < 0) { if (o.wazo.length >= 60) return -1; id = o.wazo.length; o.wazo.push(''); }
      o.wazo[id] = (name || '').trim().slice(0, 30) || 'Wazo ' + (id + 1);
      return write() ? id : -1;
    }
  };
})();
