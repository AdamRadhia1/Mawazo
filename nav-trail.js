// Remembers the pages you visited this session so "Back" returns to the page you were on.
// A results page (the board with a search) is never returned to: Back sends you to the landing page instead.
(function () {
  var K = 'mawazo-trail';
  var name = function (e) { return e.split('?')[0]; };
  if (/[?&]pre=1/.test(location.search)) return; // a page loaded out of sight is not a page you visited
  var page = location.pathname.split('/').pop() || 'home.html', cur = page + location.search;
  var trail = [];
  try { trail = JSON.parse(sessionStorage.getItem(K)) || []; } catch (e) { trail = []; }
  var save = function () { try { sessionStorage.setItem(K, JSON.stringify(trail.slice(-30))); } catch (e) { /* ignore */ } };
  if (trail[trail.length - 1] !== cur) trail.push(cur);
  save();
  var isResults = function (e) { return name(e) === 'board.html' && !/[?&]wazo=/.test(e); };
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('.nav-back, [data-back]');
    if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault();
    var i = trail.length - 2;
    while (i >= 0 && name(trail[i]) === page) i--;
    var target = 'home.html';
    if (i >= 0) { target = isResults(trail[i]) ? 'home.html' : trail[i]; trail = trail.slice(0, i); } else trail = [];
    save();
    location.href = target;
  });
})();
