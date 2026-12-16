// Cmd/Ctrl+Z undoes, and Cmd+Shift+Z (or Ctrl+Y) redoes, the last things you did on a page: deleting a wazo, removing a photo,
// saving an idea. Text boxes keep the browser's own undo while you are typing in them. The list lives on this page only.
(function () {
  var undoS = [], redoS = [], busy = false, MAX = 50;
  function editable(t) { return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }
  var api = {
    note: function () {},   // each page says how to show a short message
    // entry = { label, undo(), redo() }; both may be async
    record: function (entry) { if (busy) return; undoS.push(entry); if (undoS.length > MAX) undoS.shift(); redoS.length = 0; },
    undo: async function () {
      var e = undoS.pop(); if (!e) return;
      busy = true;
      try { await e.undo(); redoS.push(e); api.note('Undone: ' + e.label); } catch (x) { undoS.push(e); } finally { busy = false; }
    },
    redo: async function () {
      var e = redoS.pop(); if (!e) return;
      busy = true;
      try { await e.redo(); undoS.push(e); api.note('Redone: ' + e.label); } catch (x) { redoS.push(e); } finally { busy = false; }
    }
  };
  addEventListener('keydown', function (ev) {
    if (!(ev.metaKey || ev.ctrlKey) || ev.altKey || editable(ev.target)) return;
    var k = String(ev.key).toLowerCase();
    if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); api.undo(); }
    else if ((k === 'z' && ev.shiftKey) || k === 'y') { ev.preventDefault(); api.redo(); }
  });
  window.MawazoUndo = api;
})();
