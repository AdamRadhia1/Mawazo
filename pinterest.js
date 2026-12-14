// Mawazo x Pinterest.
//
// Right now this runs on SAMPLE data shaped exactly like Pinterest's v5 API responses
// (GET /v5/boards and GET /v5/boards/{id}/pins), because the Pinterest app is still waiting on trial approval.
// The sample pictures are generated colour tiles, not real Pinterest images.
//
// To go live later:
//   1. Put the token on a small server or serverless function, never in this file (anyone can read this file).
//   2. Set PROXY_URL below to that function's address. It should forward GET requests to https://api.pinterest.com
//      and add the "Authorization: Bearer <token>" header itself.
//   3. Set USE_SAMPLE to false. Nothing else in the site needs to change.
(function () {
  var USE_SAMPLE = true;
  var PROXY_URL = ''; // e.g. 'https://your-function.example.com/pinterest'

  // ---------- Sample data (same field names as the real API) ----------
  var PALETTES = [
    ['#E96467', '#CCE018'], ['#482b2b', '#E96467'], ['#5a3f3f', '#f1c9c4'], ['#1a0f0f', '#CCE018'],
    ['#9a8686', '#fff6f0'], ['#E96467', '#482b2b'], ['#CCE018', '#5a3f3f'], ['#f1c9c4', '#E96467']
  ];
  function tile(title, i) {
    var p = PALETTES[i % PALETTES.length], h = 780; // portrait like the 244 x 317 cards, so nothing is cropped
    var n = parseInt(p[0].slice(1), 16), lum = ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255;
    var ink = lum > .55 ? '#1a0f0f' : '#fff6f0'; // text colour that stays readable on the tile's edge colour
    var words = title.toUpperCase().split(' '), lines = [], cur = '';
    words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 14) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
    if (cur) lines.push(cur);
    var text = lines.map(function (l, k) {
      return '<text x="40" y="' + (h - 80 - (lines.length - 1 - k) * 44) + '" font-family="monospace" font-weight="700" font-size="36" fill="' + ink + '">' + l.replace(/&/g, '&amp;') + '</text>';
    }).join('');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="' + h + '" viewBox="0 0 600 ' + h + '">' +
      '<defs><radialGradient id="g" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="' + p[1] + '"/><stop offset="1" stop-color="' + p[0] + '"/></radialGradient></defs>' +
      '<rect width="600" height="' + h + '" fill="url(#g)"/>' + text + '</svg>';
    return { url: 'data:image/svg+xml;utf8,' + encodeURIComponent(svg), width: 600, height: h };
  }

  var SAMPLE = [
    { id: 'sample-1', name: 'Dark academia', description: 'Libraries, candlelight, old paper.', privacy: 'PUBLIC',
      pins: ['Candlelit reading nook', 'Leather bound books', 'Gothic library arches', 'Tweed and wool layers', 'Ink and quill desk', 'Rainy window study', 'Marble busts and ivy', 'Autumn campus walk'] },
    { id: 'sample-2', name: 'Lo-fi bedroom', description: 'Soft light, plants, cluttered and calm.', privacy: 'PUBLIC',
      pins: ['String lights over a bed', 'Plant shelf by the window', 'Vinyl and a lamp', 'Cozy blanket pile', 'Polaroid wall', 'Desk setup at night', 'Warm lamp corner'] },
    { id: 'sample-3', name: 'Poster ideas', description: 'Type, colour, layout.', privacy: 'PUBLIC',
      pins: ['Bold wide type poster', 'Gradient orb artwork', 'Retro gig flyer', 'Monospace layout grid', 'Chrome lettering', 'Acid green accents'] },
    { id: 'sample-4', name: 'Moodboard: summer', description: 'Sun, citrus, long evenings.', privacy: 'SECRET',
      pins: ['Citrus slices on tile', 'Golden hour rooftop', 'Linen and sandals', 'Sea glass colours', 'Picnic by the water', 'Warm film grain beach', 'Fresh peaches'] }
  ].map(function (b, bi) {
    var pins = b.pins.map(function (t, i) {
      var img = tile(t, bi * 3 + i);
      return { id: b.id + '-pin-' + (i + 1), board_id: b.id, title: t, description: b.name + ' · ' + t,
        link: null, media: { media_type: 'image', images: { '600x': img } }, created_at: '2026-12-01T00:00:00' };
    });
    return { board: {
      id: b.id, name: b.name, description: b.description, privacy: b.privacy, pin_count: pins.length,
      media: { image_cover_url: pins[0].media.images['600x'].url, pin_thumbnail_urls: pins.slice(0, 4).map(function (p) { return p.media.images['600x'].url; }) }
    }, pins: pins };
  });

  // ---------- Fetching (sample or live) ----------
  function sample(data) { return new Promise(function (res) { setTimeout(function () { res(data); }, 150); }); } // small delay so it feels real
  function live(path) {
    if (!PROXY_URL) return Promise.reject(new Error('Pinterest proxy is not set up yet'));
    return fetch(PROXY_URL + path).then(function (r) {
      if (!r.ok) throw new Error('Pinterest ' + r.status);
      return r.json();
    });
  }

  // Normalise a Pinterest pin to what board.html's cards use.
  function toCard(pin, boardName) {
    var imgs = (pin.media && pin.media.images) || {};
    var best = imgs['600x'] || imgs['400x300'] || imgs['1200x'] || imgs.originals || imgs[Object.keys(imgs)[0]];
    if (!best) return null;
    return {
      img: best.url,
      alt: pin.title || pin.description || 'Pinterest pin',
      url: pin.link || (pin.id && !USE_SAMPLE ? 'https://www.pinterest.com/pin/' + pin.id + '/' : null),
      credit: 'Pinterest' + (USE_SAMPLE ? ' (sample)' : '') + (boardName ? ' · ' + boardName : '')
    };
  }

  window.MawazoPinterest = {
    isSample: USE_SAMPLE,

    // -> [{ id, name, description, pin_count, privacy, media }]   (GET /v5/boards)
    listBoards: function () {
      if (!USE_SAMPLE) return live('/v5/boards?page_size=50').then(function (d) { return d.items || []; });
      return sample(SAMPLE.map(function (s) { return s.board; }));
    },

    // -> board cards   (GET /v5/boards/{id}/pins)
    boardCards: function (boardId, boardName) {
      if (!USE_SAMPLE) {
        return live('/v5/boards/' + encodeURIComponent(boardId) + '/pins?page_size=50').then(function (d) {
          return (d.items || []).map(function (p) { return toCard(p, boardName); }).filter(Boolean);
        });
      }
      var s = SAMPLE.filter(function (x) { return x.board.id === boardId; })[0];
      return sample(s ? s.pins.map(function (p) { return toCard(p, s.board.name); }).filter(Boolean) : []);
    },

    // Feed source for board.html: pins from the user's boards that match the search words.
    // Sample mode searches names and titles locally. Live mode would load every board's pins once, then do the same.
    search: function (q, page) {
      if (page > 1) return Promise.resolve([]); // one page is plenty for a personal set of boards
      var words = q.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
      if (!words.length) return Promise.resolve([]);
      var self = this;
      return this.listBoards().then(function (boards) {
        return Promise.all(boards.map(function (b) {
          var boardHit = words.some(function (w) { return b.name.toLowerCase().indexOf(w) !== -1; });
          return self.boardCards(b.id, b.name).then(function (cards) {
            return cards.filter(function (c) {
              var hay = (c.alt + ' ' + c.credit).toLowerCase();
              return boardHit || words.some(function (w) { return hay.indexOf(w) !== -1; });
            });
          });
        }));
      }).then(function (lists) { return [].concat.apply([], lists); });
    }
  };
})();
