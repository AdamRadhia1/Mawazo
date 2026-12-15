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

  window.MawazoWazo = {
    // wazos that have been started: they have a name or at least one saved idea
    list() {
      const o = load(), out = [];
      o.wazo.forEach((name, id) => {
        if (o.deleted[id]) return;
        const it = items(id), n = (name || '').trim();
        if (n || it.length) out.push({ id, name: n || 'Untitled wazo', count: it.length, thumb: it[0] ? it[0].src : '' });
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
    remove(id, src) {
      const o = load();
      o.saved[id] = items(id).filter(i => i.src !== src);
      return write();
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
