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
