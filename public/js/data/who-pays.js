// /research/data/who-pays-for-healthcare/: year slider and share/dollars switch. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('payers-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('payers');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var cols = all('.sc'), rows = all('.pay-list li'), grid = all('.gl'), seg = all('.seg button'), slider = $('pay-year');
  var i = cols.length - 1, end = i;
  function short(m) { var b = m / 1000; return b >= 1000 ? '$' + (b / 1000).toFixed(2) + 'T' : '$' + b.toFixed(1) + 'B'; }
  function show(n) {
    cols[i].classList.remove('on');
    i = n;
    cols[i].classList.add('on');
    var shares = D.payers.map(function (p) { return 100 * p[i] / D.total[i]; }), top = Math.max.apply(null, shares);
    rows.forEach(function (r, k) {
      r.children[1].style.width = (100 * shares[k] / top).toFixed(1) + '%';
      r.children[2].textContent = shares[k].toFixed(1) + '%';
      r.children[3].textContent = short(D.payers[k][i]);
    });
    $('pay-y').textContent = D.first + i;
    $('pay-t').textContent = short(D.total[i]);
    slider.value = D.first + i;
    slider.setAttribute('aria-valuetext', (D.first + i) + ': ' + short(D.total[i]) + ' in total');
  }
  // Share: every column fills the height. Dollars: the scale tops out at $6 trillion.
  function scale(inDollars) {
    var top = Math.ceil(D.total[end] / 1e6) * 1e6;
    cols.forEach(function (c, y) {
      D.payers.forEach(function (p, k) { c.children[k].style.height = (100 * p[y] / (inDollars ? top : D.total[y])).toFixed(2) + '%'; });
    });
    grid.forEach(function (g, k) { g.firstElementChild.textContent = inDollars ? '$' + (top / 1e6 * k / 4) + (k ? 'T' : '') : 25 * k + '%'; });
  }
  cols.forEach(function (c, n) {
    c.addEventListener('mouseenter', function () { show(n); });
    c.addEventListener('click', function () { show(n); });
  });
  seg.forEach(function (b, n) {
    b.addEventListener('click', function () {
      seg.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      scale(n === 1);
    });
  });
  slider.addEventListener('input', function () { show(Number(slider.value) - D.first); });
  all('.seg, .slide').forEach(function (el) { el.hidden = false; });
  root.classList.add('js');
  show(end);
})();
