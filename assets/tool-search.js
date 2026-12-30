/* Find-a-tool box of the tools hub: filters the tool lines as you type, keeps the words in the address (?q=), shows a count. No network. */
(function () {
  var input = document.querySelector('[data-tool-search]');
  if (!input) return;
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-tool]'));
  var cats = Array.prototype.slice.call(document.querySelectorAll('[data-cat]'));
  var status = document.getElementById('tool-search-status');
  var empty = document.getElementById('tool-empty');
  function apply() {
    var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    items.forEach(function (li) {
      var t = li.getAttribute('data-text') || '';
      var ok = words.every(function (w) { return t.indexOf(w) !== -1; });
      li.hidden = !ok;
      if (ok) shown++;
    });
    cats.forEach(function (c) {
      if (c.hasAttribute('data-always')) { c.hidden = words.length > 0; return; }
      c.hidden = !c.querySelector('[data-tool]:not([hidden])');
    });
    if (empty) empty.hidden = !(words.length && shown === 0);
    if (status) status.textContent = words.length ? (shown + (shown === 1 ? ' tool' : ' tools') + ' found') : '';
    try {
      var u = new URL(location.href);
      if (words.length) u.searchParams.set('q', input.value.trim()); else u.searchParams.delete('q');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    } catch (e) {}
  }
  var q = new URLSearchParams(location.search).get('q');
  if (q) input.value = q;
  input.addEventListener('input', apply);
  input.addEventListener('search', apply);
  apply();
})();
