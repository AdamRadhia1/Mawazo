// Vercel serverless function: searches real, human-made images from several free sources
// and returns one merged, interleaved list. Keys come from environment variables (set in Vercel).
//   UNSPLASH_KEY    (optional: Unsplash is skipped if it is not set)
//   PINTEREST_KEY   (optional: Pinterest API v5 access token; skipped if it is not set)
// Openverse, the Met Museum and the Art Institute of Chicago need no key.

const TIMEOUT_MS = 6000;

async function getJSON(url, headers) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers, signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}

async function unsplash(q) {
  const key = process.env.UNSPLASH_KEY;
  if (!key) return [];
  const d = await getJSON(
    'https://api.unsplash.com/search/photos?per_page=10&content_filter=high&query=' + encodeURIComponent(q),
    { Authorization: 'Client-ID ' + key, 'Accept-Version': 'v1' });
  return (d.results || []).map(p => ({
    img: p.urls.small,
    alt: p.alt_description || p.description || q,
    url: p.links.html + '?utm_source=mawazo&utm_medium=referral',
    credit: 'Unsplash · ' + p.user.name
  }));
}

async function pinterest(q) {
  const key = process.env.PINTEREST_KEY;
  if (!key) return [];
  const d = await getJSON(
    'https://api.pinterest.com/v5/search/partner/pins?country_code=US&limit=10&query=' + encodeURIComponent(q),
    { Authorization: 'Bearer ' + key });
  return (d.items || []).map(p => {
    const im = p.media && p.media.images;
    const src = im && ((im['600x'] || im['400x300'] || im['150x150'] || {}).url);
    return src && {
      img: src,
      alt: p.title || p.description || q,
      url: p.link || ('https://www.pinterest.com/pin/' + p.id + '/'),
      credit: 'Pinterest' + (p.title ? ' · ' + p.title : '')
    };
  }).filter(Boolean);
}

async function openverse(q) {
  const d = await getJSON(
    'https://api.openverse.org/v1/images/?page_size=10&mature=false&q=' + encodeURIComponent(q),
    { 'User-Agent': 'Mawazo/1.0' });
  return (d.results || []).filter(p => p.thumbnail || p.url).map(p => ({
    img: p.thumbnail || p.url,
    alt: p.title || q,
    url: p.foreign_landing_url,
    credit: (p.source || 'Openverse') + (p.creator ? ' · ' + p.creator : '')
  }));
}

async function artic(q) {
  const d = await getJSON(
    'https://api.artic.edu/api/v1/artworks/search?limit=10&fields=id,title,artist_title,image_id&q=' + encodeURIComponent(q));
  return (d.data || []).filter(a => a.image_id).map(a => ({
    img: 'https://www.artic.edu/iiif/2/' + a.image_id + '/full/600,/0/default.jpg',
    alt: a.title,
    url: 'https://www.artic.edu/artworks/' + a.id,
    credit: a.title + (a.artist_title ? ' · ' + a.artist_title : '')
  }));
}

async function met(q) {
  const base = 'https://collectionapi.metmuseum.org/public/collection/v1/';
  const s = await getJSON(base + 'search?hasImages=true&q=' + encodeURIComponent(q));
  const ids = (s.objectIDs || []).slice(0, 12);
  const objs = await Promise.allSettled(ids.map(id => getJSON(base + 'objects/' + id)));
  return objs.map(o => o.value).filter(o => o && o.primaryImageSmall).map(o => ({
    img: o.primaryImageSmall,
    alt: o.title,
    url: o.objectURL,
    credit: 'The Met · ' + o.title + (o.artistDisplayName ? ' · ' + o.artistDisplayName : '')
  }));
}

module.exports = async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (!q) return res.status(400).json({ error: 'Missing q' });

  const sources = [unsplash, pinterest, openverse, artic, met];
  const settled = await Promise.allSettled(sources.map(fn => fn(q)));
  const lists = settled.map(s => (s.status === 'fulfilled' ? s.value : []));

  // Interleave so every source is represented, dropping duplicate images.
  const items = [], seen = new Set();
  for (let i = 0; items.length < 18 && lists.some(l => i < l.length); i++) {
    for (const l of lists) {
      const it = l[i];
      if (it && !seen.has(it.img)) { seen.add(it.img); items.push(it); }
    }
  }

  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
  res.status(200).json({ items: items.slice(0, 18) });
};
