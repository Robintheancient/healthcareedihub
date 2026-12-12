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
  function run() {
    var v = q.value.trim().toLowerCase(), shown = 0;
    cards.forEach(function (c) { var hit = !v || c.dataset.text.indexOf(v) !== -1; c.hidden = !hit; if (hit) shown++; });
    groups.forEach(function (g) { g.hidden = !g.querySelector('.gl-card:not([hidden])'); });
    none.hidden = shown !== 0;
    count.textContent = v ? shown + (shown === 1 ? ' term matches' : ' terms match') : '';
  }
  q.addEventListener('input', run);
})();
