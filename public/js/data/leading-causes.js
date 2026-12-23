// /research/data/leading-causes-of-death/: year slider, deaths or rate, and a trend per cause. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('lcd-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('lcd'), Y = D.years;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var slider = $('lcd-year'), seg = all('.seg button'), bars = all('#lcd-bars i'), list = $('lcd-list');
  var now = Y.length - 1, rate = 0, cause = Y[now].top[0][0];
  function show(r) { return rate ? r[2].toFixed(1) : r[1].toLocaleString('en-US'); }
  function find(y, key) { return y.top.filter(function (r) { return r[0] === key; })[0]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function trend() {
    var rows = Y.map(function (y) { return find(y, cause); }), r = rows[now], held = rows.filter(Boolean);
    var top = Math.max.apply(null, held.map(function (x) { return x[1 + rate]; }));
    $('lcd-c').textContent = D.causes[cause] + ', ' + Y[now].y;
    $('lcd-v').textContent = r ? show(r) : 'Not in top 10';
    $('lcd-u').textContent = !r ? 'this year' : rate ? 'deaths per 100,000 people, adjusted for age' : 'deaths, ' + (100 * r[1] / Y[now].all).toFixed(1) + '% of all deaths';
    bars.forEach(function (b, i) { b.className = i === now ? 'on' : ''; b.style.height = rows[i] ? (95 * rows[i][1 + rate] / top).toFixed(1) + '%' : '0'; });
    $('lcd-n').textContent = 'In the top ten in ' + (held.length === Y.length ? 'all ' : '') + held.length + (held.length === Y.length ? '' : ' of ' + Y.length) + ' years.';
  }
  function draw(focus) {
    var top = Math.max.apply(null, Y[now].top.map(function (r) { return r[1 + rate]; }));
    list.textContent = '';
    Y[now].top.forEach(function (r, i) {
      var li = el('li', r[0] === 'covid' ? 'covid' : ''), b = el('button', 'n', D.causes[r[0]]), t = el('span', 't'), bar = el('i');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(r[0] === cause));
      b.addEventListener('click', function () { cause = r[0]; draw(true); });
      bar.style.width = (100 * r[1 + rate] / top).toFixed(1) + '%';
      t.appendChild(bar);
      li.appendChild(el('span', 'rk', String(i + 1))); li.appendChild(b); li.appendChild(t); li.appendChild(el('b', '', show(r)));
      list.appendChild(li);
      if (focus && r[0] === cause) b.focus();
    });
    $('lcd-t').textContent = (rate ? 'Deaths per 100,000 people, ' : 'Deaths by cause, ') + Y[now].y;
    $('lcd-out').textContent = Y[now].y;
    slider.value = Y[now].y;
    trend();
  }
  slider.addEventListener('input', function () { now = Number(slider.value) - Y[0].y; draw(); });
  seg.forEach(function (b, n) {
    b.addEventListener('click', function () {
      rate = n;
      seg.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      draw();
    });
  });
  all('.seg, .slide, .pick-tip').forEach(function (e) { e.hidden = false; });
  root.classList.add('js');
  draw();
})();
