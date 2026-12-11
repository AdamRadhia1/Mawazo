// Local dev server: serves the static pages and runs /api/* functions, like Vercel does.
// Usage:  node dev-server.js        (then open http://localhost:3000)
// Optional: UNSPLASH_KEY=... PINTEREST_KEY=... node dev-server.js   to include Unsplash locally.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.otf': 'font/otf' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname.startsWith('/api/')) {
    const file = path.join(__dirname, url.pathname + '.js');
    if (!file.startsWith(path.join(__dirname, 'api')) || !fs.existsSync(file)) {
      res.writeHead(404); return res.end('Not found');
    }
    req.query = Object.fromEntries(url.searchParams);
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    try { await require(file)(req, res); }
    catch (e) { res.statusCode = 500; res.end('Function error: ' + e.message); }
    return;
  }

  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(__dirname, p);
  if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('Mawazo running at http://localhost:' + PORT));
