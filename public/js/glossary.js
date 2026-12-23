// Glossary search: filters term cards as you type. Without JavaScript the
// search box stays hidden and every term is shown.
(function () {
  var q = document.getElementById('gl-q');
  if (!q) return;
  q.hidden = false;
  var cards = Array.prototype.slice.call(document.querySelectorAll('.gl-card'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('.gl-group'));
  var count = document.getElementById('gl-count');
  var none = document.getElementById('gl-none');
  cards.forEach(function (c) { c.dataset.text = c.textContent.toLowerCase(); });
  // Phones: one topic at a time (site.css hides the others). A link to a term opens its topic; a search looks in all of them.
  var page = groups[0].parentNode;
  var chips = Array.prototype.slice.call(document.querySelectorAll('.gl-chip'));
  function open(group) {
    groups.forEach(function (g) { g.classList.toggle('is-current', g === group); });
    chips.forEach(function (c) { if (c.hash === '#' + group.id) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
  }
  function fromHash() {
    var el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    var group = el && el.closest('.gl-group');
    if (!group) return;
    if (q.value) { q.value = ''; run(); }
    open(group);
    el.scrollIntoView();
  }
  open(groups[0]);
  page.classList.add('one-topic');
  window.addEventListener('hashchange', fromHash);
  function run() {
    var v = q.value.trim().toLowerCase(), shown = 0;
    cards.forEach(function (c) { var hit = !v || c.dataset.text.indexOf(v) !== -1; c.hidden = !hit; if (hit) shown++; });
    groups.forEach(function (g) { g.hidden = !g.querySelector('.gl-card:not([hidden])'); });
    page.classList.toggle('one-topic', !v);
    none.hidden = shown !== 0;
    count.textContent = v ? shown + (shown === 1 ? ' term matches' : ' terms match') : '';
  }
  q.addEventListener('input', run);
  fromHash();
})();
