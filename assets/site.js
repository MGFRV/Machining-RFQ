/* Small helpers loaded on every page: the menu of the article template and the scroll hint of wide tables. */
(function () {
  var nav = document.querySelector('nav .nav-inner');
  var links = document.querySelector('.nav-links');
  if (nav && links && !document.querySelector('.nav-burger')) {
    var b = document.createElement('button');
    b.className = 'nav-burger'; b.type = 'button'; b.setAttribute('aria-label', 'Menu'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<span></span><span></span><span></span>';
    b.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      b.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
    });
    nav.appendChild(b);
    links.addEventListener('click', function (e) { if (e.target.tagName === 'A') { links.classList.remove('open'); b.classList.remove('open'); } });
  }
  var wraps = document.querySelectorAll('.tbl-wrap');
  function update(w) {
    var more = w.scrollWidth > w.clientWidth + 2;
    w.classList.toggle('scrollable', more);
    w.classList.toggle('at-end', !more || w.scrollLeft + w.clientWidth >= w.scrollWidth - 2);
  }
  wraps.forEach(function (w) { update(w); w.addEventListener('scroll', function () { update(w); }, { passive: true }); });
  window.addEventListener('resize', function () { wraps.forEach(update); });
  window.addEventListener('load', function () { wraps.forEach(update); });
  var obs = document.getElementById('result');
  if (obs && window.MutationObserver) new MutationObserver(function () { document.querySelectorAll('#result .tbl-wrap').forEach(function (w) { if (!w.dataset.hint) { w.dataset.hint = 1; w.addEventListener('scroll', function () { update(w); }, { passive: true }); } update(w); }); }).observe(obs, { childList: true, subtree: true });
})();

/* Phone: when the result of a calculator is below the screen, a bar at the bottom shows its first line, follows every change and jumps to the result. */
(function () {
  var res = document.getElementById('result');
  if (!res || !window.IntersectionObserver || !window.matchMedia || !document.querySelector('.calc-form, #calc, #calculator')) return;
  var phone = window.matchMedia('(max-width: 760px)');
  var bar = document.createElement('a');
  bar.className = 'result-bar'; bar.href = '#result'; bar.hidden = true;
  bar.innerHTML = '<span class="result-bar-text"></span><span class="result-bar-go">Result &darr;</span>';
  document.body.appendChild(bar);
  var text = bar.firstChild, interacted = false, below = false;
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function rowText(e) {
    var parts = [];
    for (var j = 0; j < e.children.length; j++) { var c = clean(e.children[j].textContent); if (c) parts.push(c); }
    return parts.length > 1 ? parts[0] + ': ' + parts.slice(1, 3).join(' / ') : (parts[0] || '');
  }
  function cut(t) { return t.length > 90 ? t.slice(0, 88) + '\u2026' : t; }
  /* the line a page marks with data-headline; else the first table row whose value is in bold; else the first sentence with a number; else the first row */
  function headline() {
    var mark = res.querySelector('[data-headline]');
    if (mark) return cut(mark.tagName === 'TR' ? rowText(mark) : clean(mark.textContent));
    var rows = res.querySelectorAll('tbody tr'), i;
    for (i = 0; i < rows.length; i++) if (rows[i].querySelector('td strong')) return cut(rowText(rows[i]));
    var ps = res.querySelectorAll('p:not(.calc-note):not(.calc-hint):not(.calc-warn):not(.small)');
    for (i = 0; i < ps.length; i++) { var t = clean(ps[i].textContent); if (/\d/.test(t) && t.length > 5) return cut(t); }
    return rows.length ? cut(rowText(rows[0])) : '';
  }
  function show() {
    var on = phone.matches && interacted && below;
    if (on) text.textContent = headline() || 'Your result is below';
    bar.hidden = !on;
    document.body.classList.toggle('has-result-bar', on);
  }
  new IntersectionObserver(function (entries) {
    var r = entries[0].boundingClientRect;
    below = !entries[0].isIntersecting && r.top > 0;
    show();
  }).observe(res);
  ['input', 'change'].forEach(function (ev) { document.addEventListener(ev, function () { interacted = true; show(); }, true); });
  if (window.MutationObserver) new MutationObserver(function () { if (!bar.hidden) show(); }).observe(res, { childList: true, subtree: true, characterData: true });
  if (phone.addEventListener) phone.addEventListener('change', show);
  bar.addEventListener('click', function (e) {
    e.preventDefault();
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    res.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', '#result');
  });
})();

/* Metal price strip under the header of every page: the latest monthly average of copper, aluminium, nickel, zinc, tin and the steel index with the
   change on the month before. Monthly averages (World Bank Pink Sheet, LME settlement prices; steel is the US producer price index), not live quotes.
   Scrolls slowly; stops on hover, focus and with the Pause button (WCAG 2.2.2), stays still when the visitor asked for less motion, can be closed for
   the session, hides when scrolling down on a phone, and is not printed. Data: the live Worker, else the snapshot of the site; cached in the browser for 6 hours. */
(function () {
  var ORDER = [['copper', 'Copper'], ['aluminum', 'Aluminium'], ['nickel', 'Nickel'], ['zinc', 'Zinc'], ['tin', 'Tin'], ['steel', 'Steel PPI']];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* data of the metals page -> [{id, name, text, pct, month}] ; a series with fewer than two months is left out */
  function items(data) {
    var out = [];
    if (!data || !data.series) return out;
    ORDER.forEach(function (o) {
      var s = null, i;
      for (i = 0; i < data.series.length; i++) if (data.series[i].id === o[0]) s = data.series[i];
      if (!s || !s.points || s.points.length < 2) return;
      var a = s.points[s.points.length - 1], b = s.points[s.points.length - 2];
      if (!(a[1] > 0) || !(b[1] > 0)) return;
      var idx = s.kind === 'index';
      out.push({ id: o[0], name: o[1], month: a[0], pct: (a[1] / b[1] - 1) * 100,
        text: idx ? a[1].toFixed(1) : '$' + Math.round(a[1]).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '/t' });
    });
    return out;
  }
  function monthLabel(m) { var p = String(m).split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  window.pmMetalStrip = { items: items, monthLabel: monthLabel };

  /* the 32 px under the header are kept free by the style sheet from the first paint; every way out without a strip gives them back */
  var off = function () { if (document.body) document.body.classList.add('ticker-off'); };
  var nav = document.querySelector('nav');
  if (!nav || !document.body || document.querySelector('.metal-ticker') || window.top !== window.self) { off(); return; }
  try { if (sessionStorage.getItem('pm-ticker-off')) { off(); return; } } catch (e) { /* storage blocked: show it */ }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia && window.matchMedia('(max-width: 760px)');
  var KEY = 'pm-metals-strip', TTL = 6 * 3600 * 1000;
  var bar = document.createElement('div');
  bar.className = 'metal-ticker'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Metal prices, monthly averages');
  bar.innerHTML = '<a class="mt-label" href="/tools/metal-prices/">Metals</a><div class="mt-view"><ul class="mt-track"><li class="mt-wait">Metal prices \u2026</li></ul></div>' +
    '<button type="button" class="mt-btn mt-pause" aria-pressed="false" aria-label="Pause the scrolling">Pause</button><button type="button" class="mt-btn mt-close" aria-label="Hide the metal prices">\u00d7</button>';
  var anchor = document.querySelector('.nav-links') || nav;
  anchor.parentNode.insertBefore(bar, anchor.nextSibling);
  var view = bar.querySelector('.mt-view'), track = bar.querySelector('.mt-track'), label = bar.querySelector('.mt-label');
  var pause = bar.querySelector('.mt-pause'), close = bar.querySelector('.mt-close');
  function place() { bar.style.top = Math.round(nav.getBoundingClientRect().bottom) + 'px'; }
  place(); window.addEventListener('resize', place);

  function li(it) {
    var up = it.pct >= 0.05, down = it.pct <= -0.05;
    var arrow = up ? '\u25B2' : down ? '\u25BC' : '\u25AC';
    var pct = (up ? '+' : down ? '\u2212' : '') + Math.abs(it.pct).toFixed(1) + '%';
    return '<li class="mt-item"><a href="/tools/metal-prices/?metal=' + it.id + '" tabindex="-1"><span class="mt-name">' + it.name + '</span> <span class="mt-val">' + it.text +
      '</span> <span class="mt-chg ' + (up ? 'up' : down ? 'down' : 'flat') + '"><span aria-hidden="true">' + arrow + '</span> ' + pct + '</span></a></li>';
  }
  function render(list) {
    if (!list.length) { bar.hidden = true; off(); return; }
    var month = list.reduce(function (m, x) { return x.month > m ? x.month : m; }, '');
    label.innerHTML = '<span class="mt-long">Metals \u00b7 ' + monthLabel(month) + ' avg</span><span class="mt-short">' + MON[Number(String(month).split('-')[1]) - 1] + ' avg</span>';
    label.title = 'Monthly average prices in US dollars per tonne (LME settlement, World Bank); steel is the US producer price index. All metals \u2192';
    var one = list.map(li).join('');
    track.innerHTML = one;
    if (still) { view.classList.add('still'); return; }
    var w = track.scrollWidth, vw = view.clientWidth || 600, copies = Math.max(1, Math.ceil(vw / Math.max(w, 1))) + 1, html = one, k;
    for (k = 0; k < copies; k++) html += one.replace(/<li class="mt-item">/g, '<li class="mt-item" aria-hidden="true">');
    track.innerHTML = html;
    track.style.setProperty('--mt-shift', '-' + w + 'px');
    track.style.animationDuration = Math.max(20, Math.round(w / 40)) + 's';
    track.classList.add('run');
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), list: list })); } catch (e) { /* ignore */ } }
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cached = null; }
  if (cached && cached.list && cached.list.length) render(cached.list);
  if (!cached || !cached.t || Date.now() - cached.t > TTL) {
    var get = function (url, ms) {
      var c = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (c) c.abort(); }, ms);
      return fetch(url, c ? { signal: c.signal } : {}).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (j) { clearTimeout(t); return j; });
    };
    get('https://pm-metals.pmrfq.workers.dev/api/metals', 4000).catch(function () { return get('/tools/data/metals-monthly.json', 8000); }).then(function (d) {
      var list = items(d); if (!list.length) throw new Error('no data');
      render(list); save(list);
    }).catch(function () { if (!cached || !cached.list) { bar.hidden = true; off(); } });
  }
  pause.addEventListener('click', function () {
    var on = bar.classList.toggle('paused'); pause.setAttribute('aria-pressed', String(on)); pause.textContent = on ? 'Play' : 'Pause'; pause.setAttribute('aria-label', on ? 'Resume the scrolling' : 'Pause the scrolling');
  });
  close.addEventListener('click', function () {
    bar.hidden = true; off();
    try { sessionStorage.setItem('pm-ticker-off', '1'); } catch (e) { /* ignore */ }
  });
  /* on a phone: away while the visitor reads downwards, back on the first scroll up */
  var last = window.pageYOffset || 0;
  window.addEventListener('scroll', function () {
    var y = window.pageYOffset || 0;
    if (phone && phone.matches) bar.classList.toggle('away', y > last && y > 120);
    last = y;
  }, { passive: true });
})();
