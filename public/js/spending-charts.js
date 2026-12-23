// Medicare by year and Medicaid by state (home page, and one each under /research/data/). The page already shows the first view;
// this turns on the controls. All figures come from the JSON block that the page was built with.
(function () {
  var src = document.getElementById('spending-data');
  if (!src) return;
  var D = JSON.parse(src.textContent);
  var root = document.getElementById('data');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, el) { return Array.prototype.slice.call((el || root).querySelectorAll(sel)); };

  // Total / per person / federal share buttons
  function toggles(attr, show) {
    var buttons = all('[' + attr + ']');
    buttons.forEach(function (b, i) {
      b.addEventListener('click', function () {
        buttons.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        show(i);
      });
    });
  }

  // Medicare by year
  function medicare() {
    var cols = all('.col'), grid = all('.gl'), partd = root.querySelector('.partd'), slider = $('mcare-year');
    var view = 0, year = D.first + cols.length - 1;
    function money(v) {
      if (view === 1) return '$' + v.toLocaleString('en-US');
      return v >= 1000 ? '$' + (v / 1000).toFixed(2) + 'T' : '$' + v.toFixed(1) + 'B';
    }
    function showYear(y) {
      var V = D.views[view], i = y - D.first, g = V.growth[i];
      cols[year - D.first].classList.remove('on');
      year = y;
      cols[i].classList.add('on');
      $('yr-y').textContent = y;
      $('yr-v').textContent = money(V.values[i]);
      $('yr-u').textContent = V.unit;
      $('yr-c').textContent = g === null ? 'First year shown' : (g > 0 ? '+' : g < 0 ? '\u2212' : '') + Math.abs(g).toFixed(1) + '%';
      $('yr-x').textContent = i === 0 ? 'Starting point' : (V.values[i] / V.values[0]).toFixed(1) + ' times as much';
      slider.value = y;
      slider.setAttribute('aria-valuetext', y + ': ' + money(V.values[i]));
    }
    function showView(n) {
      view = n;
      var V = D.views[n], pct = function (v) { return (100 * v / V.top).toFixed(2) + '%'; };
      $('mcare-h').textContent = V.title;
      cols.forEach(function (c, i) { c.firstElementChild.style.height = pct(V.values[i]); });
      grid.forEach(function (g, i) { g.style.bottom = pct(V.grid[i][0]); g.firstElementChild.textContent = V.grid[i][1]; });
      partd.style.bottom = 'calc(' + pct(V.values[2006 - D.first]) + ' + 4px)';
      showYear(year);
    }
    cols.forEach(function (c, i) {
      c.addEventListener('mouseenter', function () { showYear(D.first + i); });
      c.addEventListener('click', function () { showYear(D.first + i); });
    });
    slider.addEventListener('input', function () { showYear(Number(slider.value)); });
    toggles('data-view', showView);
    showYear(year);
  }

  // Medicaid by state
  function medicaid() {
    var shapes = all('path[data-st]'), chips = all('button[data-st]'), tip = root.querySelector('.map-tip');
    var picks = [$('pick-a'), $('pick-b')], rings = [$('ring-a'), $('ring-b')], last = 1, measure = 0;
    function compare() {
      var S = picks.map(function (p) { return D.states[p.value]; });
      picks.forEach(function (p, i) { rings[i].setAttribute('d', $('st-' + p.value).getAttribute('d')); });
      all('[data-cmp]').forEach(function (box, k) {
        var top = k === 2 ? 100 : Math.max(S[0].v[k], S[1].v[k]);
        all('.r', box).forEach(function (r, i) {
          r.children[0].textContent = picks[i].value;
          r.children[1].style.width = (100 * S[i].v[k] / top).toFixed(1) + '%';
          r.children[2].textContent = S[i].t[k];
        });
        var ranks = S[0].name + ' ranks ' + S[0].r[k] + ' of ' + shapes.length + ', ' + S[1].name + ' ' + S[1].r[k] + '.';
        box.querySelector('small').textContent = k === 0 ? ranks : k === 1 ? D.us[0] + ranks : D.us[1];
      });
    }
    // A click replaces whichever state was picked longer ago.
    function pick(code) {
      if (picks[0].value === code || picks[1].value === code) return;
      last = 1 - last;
      picks[last].value = code;
      compare();
    }
    function showMeasure(n) {
      measure = n;
      $('mcaid-h').textContent = D.measures[n].title;
      shapes.concat(chips).forEach(function (el) { el.setAttribute('class', 'b' + D.states[el.getAttribute('data-st')].b[n]); });
      all('[data-scale]').forEach(function (s, i) { s.hidden = i !== n; });
    }
    shapes.forEach(function (p) {
      var code = p.getAttribute('data-st'), s = D.states[code];
      p.addEventListener('mouseenter', function () {
        tip.children[0].textContent = s.t[measure];
        tip.children[1].textContent = s.name;
        tip.style.left = Math.min(88, Math.max(12, s.x / 9.75)) + '%';
        tip.style.top = s.y / 6.1 + '%';
        tip.hidden = false;
      });
      p.addEventListener('click', function () { pick(code); });
    });
    root.querySelector('.map-box').addEventListener('mouseleave', function () { tip.hidden = true; });
    chips.forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-st')); }); });
    picks.forEach(function (p, i) { p.addEventListener('change', function () { last = i; compare(); }); });
    toggles('data-measure', showMeasure);
  }

  if ($('mcare-year')) medicare();
  if ($('pick-a')) medicaid();
  all('.seg, .slide, .small-st, .cmp-pick, .pick-hint').forEach(function (el) { el.hidden = false; });
  root.classList.add('js');
})();
