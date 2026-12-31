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

/* Print: the tool page carries its address (the numbers are in it) and the date; a button for people who do not know Ctrl+P. */
(function () {
  var card = document.querySelector('.tool-card');
  var host = document.querySelector('article.article-content');
  if (!card || !host || !window.print) return;
  var row = document.createElement('div');
  row.className = 'calc-actions print-btn-row';
  row.innerHTML = '<button type="button" class="print-btn">Print or save as PDF</button>';
  card.parentNode.insertBefore(row, card.nextSibling);
  row.firstChild.addEventListener('click', function () { window.print(); });
  var src = null;
  window.addEventListener('beforeprint', function () {
    if (src) return;
    src = document.createElement('p');
    src.className = 'print-source';
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    src.textContent = 'Source: ' + location.href + ' \u00b7 precisionmachining.co \u00b7 printed ' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '. Check the numbers against your drawing and your standard before you cut.';
    host.appendChild(src);
  });
  window.addEventListener('afterprint', function () { if (src && src.parentNode) src.parentNode.removeChild(src); src = null; });
})();

/* Keyboard: a "Skip to content" link as the first thing a Tab reaches; it jumps past the menu to the calculator, or to the page title. */
(function () {
  var target = document.getElementById('calculator') || document.querySelector('h1');
  if (!target || document.querySelector('.skip-link')) return;
  if (!target.id) target.id = 'page-title';
  target.setAttribute('tabindex', '-1');
  var a = document.createElement('a');
  a.className = 'skip-link'; a.href = '#' + target.id; a.textContent = 'Skip to content';
  document.body.insertBefore(a, document.body.firstChild);
})();
