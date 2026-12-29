/* The client portal, after decryption: menu, search, filters, days left, clock, print, sign out.
   This file is public: never write a client name or a finding in it. */
(function () {
  var d = document, root = d.documentElement, own = /internal\.html$/.test(location.pathname) ? '_own' : ((/\/app\/([0-9a-f]{16})\//.exec(location.pathname) || [])[1] || ''),
    KEY = 'tc_portal_key' + own, UNTIL = 'tc_portal_until' + own;        /* a second password has its own place */
  function $(id) { return d.getElementById(id); }
  function all(q, el) { return [].slice.call((el || d).querySelectorAll(q)); }

  /* menu on small screens */
  var menu = $('menu');
  function open(on) { root.classList.toggle('open', on); menu.setAttribute('aria-expanded', on ? 'true' : 'false'); menu.textContent = on ? 'Close' : 'Menu'; }
  if (menu) menu.addEventListener('click', function () { open(!root.classList.contains('open')); });

  /* keys: "/" goes to the search box, Esc closes the menu */
  d.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && root.classList.contains('open')) { open(false); menu.focus(); return; }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) { e.preventDefault(); var box = $('q') || d.querySelector('input.search'); if (box) box.focus(); }
  });

  /* sign out: forget the key everywhere on this device */
  var out = $('signout');
  if (out) out.addEventListener('click', function () {
    [window.sessionStorage, window.localStorage].forEach(function (s) { try { s.removeItem(KEY); s.removeItem(UNTIL); } catch (e) {} });
    location.replace(own === '_own' ? 'internal.html' : 'index.html');
  });
  var pr = $('print');
  if (pr) pr.addEventListener('click', function () { all('details').forEach(function (x) { x.open = true; }); window.print(); });

  /* days left, from the dates, in UTC, on the day you read it */
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function live() {
    var n = new Date(), t0 = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
    all('[data-date]').forEach(function (el) {
      var p = el.getAttribute('data-date').split('-'), left = Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - t0) / 864e5);
      el.classList.toggle('u-hot', left >= 0 && left <= 14); el.classList.toggle('u-warm', left > 14 && left <= 60);
      el.classList.toggle('passed', left < 0);
      all('[data-days]', el).forEach(function (x) { x.textContent = String(Math.abs(left)); });
      all('[data-unit]', el).forEach(function (x) { x.textContent = left < 0 ? (left === -1 ? 'day ago' : 'days ago') : (left === 1 ? 'day left' : 'days left'); });
    });
  }
  live();
  var clock = $('clock');
  function tick() { var n = new Date(); clock.textContent = p2(n.getUTCHours()) + ':' + p2(n.getUTCMinutes()) + ':' + p2(n.getUTCSeconds()) + ' UTC'; }
  if (clock) { tick(); setInterval(tick, 1000); }

  /* filter boxes on long lists */
  all('input.search').forEach(function (box) {
    var list = $(box.getAttribute('data-list')); if (!list) return;
    var rows = all('[data-q]', list);
    box.addEventListener('input', function () {
      var q = box.value.trim().toLowerCase(), keep = [];
      rows.forEach(function (el) {
        var hit = !q || (el.getAttribute('data-q') + ' ' + el.textContent).toLowerCase().indexOf(q) > -1;
        el.style.display = hit ? '' : 'none';
        if (hit && q && el.tagName === 'LI') keep.push(el);
      });
      keep.forEach(function (el) { var x = el.closest('details'); if (x) { x.style.display = ''; x.open = true; } });
    });
  });

  /* search page: the index is inside this (encrypted) page; the words stay after the # and are never sent */
  var idx = $('index'), hits = $('hits');
  if (idx && hits) {
    var data = JSON.parse(idx.textContent), q = $('q'), note = $('found');
    data.rows.forEach(function (r) { r.t = (data.pages[r[0]][1] + ' ' + r[2] + ' ' + r[3]).toLowerCase(); });
    var mark = function (el, text, words) {
      var low = text.toLowerCase(), i = 0;
      while (i < text.length) {
        var at = -1, w = '';
        words.forEach(function (x) { var k = low.indexOf(x, i); if (k > -1 && (at < 0 || k < at)) { at = k; w = x; } });
        if (at < 0) break;
        el.appendChild(d.createTextNode(text.slice(i, at)));
        var m = d.createElement('mark'); m.textContent = text.slice(at, at + w.length); el.appendChild(m);
        i = at + w.length;
      }
      el.appendChild(d.createTextNode(text.slice(i)));
    };
    var draw = function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean), found = [];
      hits.textContent = '';
      if (words.length) found = data.rows.filter(function (r) { return words.every(function (w) { return r.t.indexOf(w) > -1; }); });
      var head = function (r) { var h = (data.pages[r[0]][1] + ' ' + r[2]).toLowerCase(); return words.every(function (w) { return h.indexOf(w) > -1; }) ? 0 : 1; };
      found.map(function (r, i) { return [head(r), i, r]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 100).forEach(function (x) {
        var r = x[2], pg = data.pages[r[0]], li = d.createElement('li'), a = d.createElement('a'), p = d.createElement('p');
        a.href = pg[0] + (r[1] ? '#' + r[1] : ''); mark(a, r[2] ? pg[1] + ' · ' + r[2] : pg[1], words); mark(p, r[3], words);
        li.appendChild(a); li.appendChild(p); hits.appendChild(li);
      });
      note.textContent = !words.length ? 'Type a company, a price or a word.' :
        !found.length ? 'Nothing found. Try one word, for example a company name.' :
        found.length + (found.length === 1 ? ' result' : ' results') + (found.length > 100 ? ', the first 100 shown' : '');
      history.replaceState(null, '', words.length ? '#q=' + encodeURIComponent(q.value) : location.pathname);
    };
    var read = function () { var m = /[#&]q=([^&]*)/.exec(location.hash); if (m) try { q.value = decodeURIComponent(m[1]); } catch (e) {} draw(); };
    read(); window.addEventListener('hashchange', read); q.addEventListener('input', draw); q.focus();
  }
  var form = $('find');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!hits) location.href = form.getAttribute('data-to') + '#q=' + encodeURIComponent($('q').value);
  });
})();
