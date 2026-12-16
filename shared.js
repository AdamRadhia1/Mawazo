// Mawazo "shared wazos": photos that members choose to make public.
//  - A photo is only ever shared from a wazo its owner has set to Public (the default is Private).
//  - The photo is described in keywords on the owner's device (scanner.js), then uploaded with those keywords.
//  - The board searches the keywords and shows matching shared photos next to the regular results.
//  - The owner can switch the wazo back to Private, replace the photo or delete the wazo: the photo is deleted for good.
// Members are anonymous (Supabase "anonymous sign-in"): no name or email is ever attached. See supabase-sharing.sql.
(function () {
  var URL_ = 'https://jqvbemzrgjzkjavdtnuh.supabase.co';
  var KEY_ = 'sb_publishable_rqR0-WPCo8A74tVZsXfITg_xhPEzzJO'; // publishable key: safe to be public
  var AUTH = 'mawazo-member', BUCKET = 'shared';

  function readAuth() { try { return JSON.parse(localStorage.getItem(AUTH)) || null; } catch (e) { return null; } }
  function writeAuth(a) { try { localStorage.setItem(AUTH, JSON.stringify(a)); } catch (e) { /* blocked storage */ } }
  function pack(j) {
    if (!j || !j.access_token || !j.user) return null;
    return { access: j.access_token, refresh: j.refresh_token, uid: j.user.id, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000 };
  }
  function post(path, body, token) {
    return fetch(URL_ + path, { method: 'POST', headers: { apikey: KEY_, Authorization: 'Bearer ' + (token || KEY_), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  // A member session, created on first use and refreshed when it runs out. null = sharing isn't available right now.
  async function session() {
    var a = readAuth();
    if (a && a.exp > Date.now()) return a;
    try {
      if (a && a.refresh) {
        var r = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: a.refresh });
        if (r.ok) { a = pack(await r.json()); if (a) { writeAuth(a); return a; } }
      }
      var s = await post('/auth/v1/signup', {});
      if (!s.ok) return null;
      a = pack(await s.json());
      if (a) writeAuth(a);
      return a;
    } catch (e) { return null; }
  }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); }
  function cleanLabels(l) { return (l || []).map(function (x) { return String(x).toLowerCase().replace(/[^a-z0-9 -]/g, '').trim(); }).filter(Boolean).slice(0, 8); }
  var publicUrl = function (path) { return URL_ + '/storage/v1/object/public/' + BUCKET + '/' + path.split('/').map(encodeURIComponent).join('/'); };

  window.MawazoShare = {
    // Scans the photo on this device, then uploads it with its keywords. Resolves { path } or { error }.
    async share(blob) {
      var s = await session();
      if (!s) return { error: "Sharing isn't available right now. The wazo stays public, so try again later." };
      var labels;
      try { labels = cleanLabels(await window.MawazoScanner.classify(blob)); } catch (e) { return { error: "Couldn't scan the photo, so it was not shared." }; }
      if (!labels.length) return { error: "Couldn't tell what is in the photo, so it was not shared." };
      var path = s.uid + '/' + uuid() + '.jpg';
      try {
        var up = await fetch(URL_ + '/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', headers: { apikey: KEY_, Authorization: 'Bearer ' + s.access, 'Content-Type': 'image/jpeg' }, body: blob });
        if (!up.ok) return { error: "The photo couldn't be uploaded." };
        var row = await fetch(URL_ + '/rest/v1/shared_images', { method: 'POST', headers: { apikey: KEY_, Authorization: 'Bearer ' + s.access, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ path: path, labels: labels }) });
        if (!row.ok) { this.unshare(path); return { error: "The photo couldn't be listed for search." }; }
        return { path: path, labels: labels };
      } catch (e) { return { error: "The photo couldn't be uploaded (no connection)." }; }
    },
    // Deletes the photo and its search entry for good. Resolves true when it is gone.
    async unshare(path) {
      if (!path) return true;
      var s = await session();
      if (!s) return false;
      try {
        var h = { apikey: KEY_, Authorization: 'Bearer ' + s.access };
        await fetch(URL_ + '/rest/v1/shared_images?path=eq.' + encodeURIComponent(path), { method: 'DELETE', headers: h });
        var r = await fetch(URL_ + '/storage/v1/object/' + BUCKET + '/' + path, { method: 'DELETE', headers: h });
        return r.ok || r.status === 404;
      } catch (e) { return false; }
    },
    // For the board: shared photos whose keywords match the search, as board results.
    async search(q, page) {
      try {
        var per = 12;
        var r = await post('/rest/v1/rpc/search_shared', { q: String(q || '').slice(0, 80), n: per, skip: ((page || 1) - 1) * per });
        if (!r.ok) return [];
        return (await r.json()).map(function (x) {
          return { img: publicUrl(x.path), alt: (x.labels || []).join(', '), url: publicUrl(x.path), credit: 'Shared by a Mawazo member' };
        });
      } catch (e) { return []; }
    }
  };
})();
