// Mawazo "taste": what the site learns from image scans.
//  1. On this device (always on): scan keywords are remembered in localStorage and mixed into the board.
//  2. Shared across everyone (OFF until you fill in the two values below): only the anonymous keywords
//     are sent, never the photos. See supabase-setup.sql for the free database this talks to.
(function () {
  // Fill these in after creating a free Supabase project (Project Settings -> API). The anon key is meant to be public.
  var SUPABASE_URL = 'https://jqvbemzrgjzkjavdtnuh.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_rqR0-WPCo8A74tVZsXfITg_xhPEzzJO'; // publishable key: safe to be public

  var KEY = 'mawazo-taste';
  var HALF_LIFE_DAYS = 30; // older scans count for less, so taste can change over time

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { terms: {}, scans: 0 }; }
    catch (e) { return { terms: {}, scans: 0 }; }
  }
  function save(t) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) { /* storage full or blocked */ } }
  function headers() {
    return { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  }

  window.Mawazo = {
    sharingOn: !!(SUPABASE_URL && SUPABASE_ANON_KEY),

    // labels = scan keywords, best match first.
    recordScan: function (labels) {
      var t = load();
      t.scans++;
      labels.forEach(function (l, i) {
        var e = t.terms[l] || { w: 0 };
        e.w = (e.w || 0) + (labels.length - i); // best match counts most
        e.t = Date.now();
        t.terms[l] = e;
      });
      save(t);
      if (this.sharingOn) {
        try {
          fetch(SUPABASE_URL + '/rest/v1/scan_terms', {
            method: 'POST', keepalive: true,
            headers: Object.assign({ Prefer: 'return=minimal' }, headers()),
            body: JSON.stringify(labels.map(function (term) { return { term: term }; }))
          }).catch(function () {});
        } catch (e) { /* sharing is best effort */ }
      }
    },

    // This device's favourite keywords, newest and most-used first.
    topTaste: function (n) {
      var t = load(), now = Date.now();
      return Object.keys(t.terms).map(function (k) {
        var v = t.terms[k];
        return [k, (v.w || 0) * Math.pow(0.5, (now - (v.t || now)) / (HALF_LIFE_DAYS * 864e5))];
      }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 4).map(function (x) { return x[0]; });
    },

    // Popular keywords across everyone (empty when sharing is off or unreachable). Cached for 10 minutes.
    trending: function (n) {
      if (!this.sharingOn) return Promise.resolve([]);
      try {
        var c = JSON.parse(sessionStorage.getItem('mawazo-trending') || 'null');
        if (c && Date.now() - c.at < 6e5) return Promise.resolve(c.terms.slice(0, n || 4));
      } catch (e) { /* ignore */ }
      return fetch(SUPABASE_URL + '/rest/v1/rpc/trending_terms', {
        method: 'POST', headers: headers(), body: JSON.stringify({ days: 14, n: 8 })
      }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
        var terms = rows.map(function (r) { return r.term; });
        try { sessionStorage.setItem('mawazo-trending', JSON.stringify({ at: Date.now(), terms: terms })); } catch (e) { /* ignore */ }
        return terms.slice(0, n || 4);
      }).catch(function () { return []; });
    },

    // Wipes what this device has learned. (Anonymous shared keywords carry no ID, so they can't be traced back.)
    forget: function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  };
})();
