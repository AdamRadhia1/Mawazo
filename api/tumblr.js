// Vercel serverless function: searches public Tumblr photo posts by tag.
// The API key comes from the TUMBLR_KEY environment variable (set in Vercel), never from code.
module.exports = async (req, res) => {
  const key = process.env.TUMBLR_KEY || process.env.TUMBLR_API_KEY;
  if (!key) return res.status(500).json({ error: 'TUMBLR_KEY is not set' });

  const q = String(req.query.q || '').trim().slice(0, 60);
  if (!q) return res.status(400).json({ error: 'Missing q' });

  // Try the full thought as a tag first, then its first word.
  const tags = [q, q.split(/\s+/)[0]].filter((t, i, a) => t && a.indexOf(t) === i);
  const out = [];
  try {
    for (const tag of tags) {
      const r = await fetch('https://api.tumblr.com/v2/tagged?limit=20&tag=' +
        encodeURIComponent(tag) + '&api_key=' + encodeURIComponent(key));
      if (!r.ok) continue;
      const data = await r.json();
      for (const p of data.response || []) {
        const photo = p.photos && p.photos[0];
        const src = photo && (photo.alt_sizes && photo.alt_sizes.find(s => s.width <= 640) || photo.original_size);
        if (p.type === 'photo' && src && !out.some(o => o.img === src.url)) {
          out.push({ img: src.url, url: p.post_url, blog: p.blog_name });
        }
      }
      if (out.length >= 6) break;
    }
  } catch (e) {
    return res.status(502).json({ error: 'Tumblr request failed' });
  }
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
  res.status(200).json({ items: out.slice(0, 6) });
};
