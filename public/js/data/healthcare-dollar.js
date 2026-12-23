// /research/data/where-healthcare-dollar-goes/: year slider and part picker. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('dollar-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('dollar');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var buttons = all('.dol-list button'), strip = all('.strip i'), pays = all('.pbars > div'), slider = $('dol-year');
  var pick = 0, i = D.total.length - 1;
  function cents(v) { return (v < 0.95 ? v.toFixed(1) : String(Math.round(v))) + '\u00a2'; }
  function dollars(m) { var b = m / 1000; return b >= 1000 ? '$' + (b / 1000).toFixed(2) + ' trillion' : '$' + b.toFixed(1) + ' billion'; }
  function draw() {
    var year = D.first + i, G = D.groups[pick], amount = G.v[i];
    var shares = D.groups.map(function (g) { return 100 * g.v[i] / D.total[i]; }), top = Math.max.apply(null, shares);
    buttons.forEach(function (b, k) {
      b.setAttribute('aria-pressed', String(k === pick));
      b.children[1].style.width = (100 * shares[k] / top).toFixed(1) + '%';
      b.children[2].textContent = cents(shares[k]);
      strip[k].style.flexGrow = shares[k].toFixed(2);
      strip[k].className = k === pick ? 'on' : '';
    });
    $('dol-out').textContent = year;
    slider.setAttribute('aria-valuetext', String(year));
    $('dol-h').textContent = G.name + ': ' + cents(shares[pick]) + ' of every healthcare dollar in ' + year;
    $('dol-n').textContent = G.name;
    $('dol-v').textContent = cents(shares[pick]);
    $('dol-t').textContent = dollars(amount);
    var g = i ? 100 * (amount / G.v[i - 1] - 1) : null;
    $('dol-c').textContent = g === null ? 'First year shown' : (g >= 0.05 ? '+' : g <= -0.05 ? '\u2212' : '') + Math.abs(g).toFixed(1) + '%';
    $('dol-a').textContent = G.about;
    $('dol-p').hidden = !G.p;
    $('dol-np').hidden = !!G.p;
    if (G.p) pays.forEach(function (row, k) {
      var v = 100 * G.p[k][i] / amount;
      row.children[1].style.width = v.toFixed(1) + '%';
      row.children[2].textContent = v.toFixed(0) + '%';
    });
  }
  function choose(k) { return function () { pick = k; draw(); }; }
  buttons.forEach(function (b, k) { b.addEventListener('click', choose(k)); });
  strip.forEach(function (b, k) { b.addEventListener('click', choose(k)); });
  slider.addEventListener('input', function () { i = Number(slider.value) - D.first; draw(); });
  root.querySelector('.slide').hidden = false;
  root.classList.add('js');
  draw();
})();
