// Map, year slider and two-state comparison (StateCompare.astro). Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('sc-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('sc');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };
  var shapes = all('path[data-st]'), chips = all('button[data-st]'), tip = root.querySelector('.map-tip'), slider = $('sc-year');
  var picks = [$('pick-a'), $('pick-b')], rings = [$('ring-a'), $('ring-b')], lines = [$('tr-a'), $('tr-b')], keys = [$('key-a'), $('key-b')];
  var end = D.periods.length - 1, now = end, last = 1;
  function show(v, unit) {
    if (v === null) return 'n/a';
    return unit === '%' ? v.toFixed(1) + '%' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.round(v / 1000).toLocaleString('en-US') + 'K';
  }
  function line(s) {
    return s.reduce(function (d, v, i) {
      return v === null ? d : d + (d && s[i - 1] !== null ? 'L' : 'M') + (100 * i / end).toFixed(2) + ',' + (100 - 100 * v / D.top).toFixed(2);
    }, '');
  }
  function compare() {
    var S = picks.map(function (p) { return D.states[p.value]; });
    picks.forEach(function (p, i) {
      rings[i].setAttribute('d', $('st-' + p.value).getAttribute('d'));
      lines[i].setAttribute('d', line(S[i].v[0]));
      keys[i].textContent = S[i].n;
    });
    all('[data-cmp]').forEach(function (box, k) {
      var unit = D.measures[k].unit, pair = S.map(function (s) { return s.v[k][now]; }), top = Math.max(pair[0] || 0, pair[1] || 0, 0.1);
      box.querySelector('h3 b').textContent = show(D.us[k][now], unit);
      all('.r', box).forEach(function (r, i) {
        r.children[0].textContent = picks[i].value;
        r.children[1].style.width = (100 * (pair[i] || 0) / top).toFixed(1) + '%';
        r.children[2].textContent = show(pair[i], unit);
      });
    });
  }
  function year(i) {
    now = i;
    $('sc-y').textContent = D.periods[i];
    $('sc-us').textContent = show(D.us[0][i], '%');
    $('sc-now').style.left = 100 * i / end + '%';
    shapes.concat(chips).forEach(function (el) {
      var v = D.states[el.getAttribute('data-st')].v[0][i];
      el.setAttribute('class', v === null ? 'none' : 'b' + D.cuts.filter(function (c) { return v >= c; }).length);
    });
    slider.value = i;
    slider.setAttribute('aria-valuetext', D.periods[i] + ', U.S. ' + show(D.us[0][i], '%'));
    compare();
  }
  // A click replaces whichever state was picked longer ago.
  function pick(code) {
    if (picks[0].value === code || picks[1].value === code) return;
    last = 1 - last;
    picks[last].value = code;
    compare();
  }
  shapes.forEach(function (p) {
    var code = p.getAttribute('data-st'), s = D.states[code];
    p.addEventListener('mouseenter', function () {
      tip.children[0].textContent = show(s.v[0][now], '%');
      tip.children[1].textContent = s.n;
      tip.style.left = Math.min(88, Math.max(12, s.x / 9.75)) + '%';
      tip.style.top = s.y / 6.1 + '%';
      tip.hidden = false;
    });
    p.addEventListener('click', function () { pick(code); });
  });
  root.querySelector('.map-box').addEventListener('mouseleave', function () { tip.hidden = true; });
  chips.forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-st')); }); });
  picks.forEach(function (p, i) { p.addEventListener('change', function () { last = i; compare(); }); });
  slider.addEventListener('input', function () { year(Number(slider.value)); });
  all('.slide, .small-st, .cmp-pick, .pick-hint').forEach(function (el) { el.hidden = false; });
  root.classList.add('js');
  year(end);
})();
