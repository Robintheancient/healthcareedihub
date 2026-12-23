// /research/data/highest-cost-medicare-drugs/: sort, Part D or Part B, and year. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('drugs-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('drugs'), list = document.getElementById('drug-list');
  var part = 0, by = 0, year = D.years.length - 1;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function bil(v) { return v >= 1e9 ? '$' + (v / 1e9).toFixed(1) + 'B' : '$' + Math.round(v / 1e6) + 'M'; }
  function usd(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function value(d) { var c = d[2][year]; return by ? c[0] / c[1] : c[0]; }
  function draw() {
    var rows = D[part ? 'B' : 'D'].filter(function (d) { var c = d[2][year]; return c && (!by || c[1] >= D.minPatients); });
    rows.sort(function (a, b) { return value(b) - value(a); });
    rows = rows.slice(0, 15);
    list.textContent = '';
    rows.forEach(function (d) {
      var c = d[2][year], li = el('li'), n = el('span', 'n', d[0]), t = el('span', 't'), bar = el('i'), each = usd(c[0] / c[1]), who = c[1].toLocaleString('en-US') + ' patients';
      n.appendChild(el('small', '', d[1]));
      bar.style.width = (100 * value(d) / value(rows[0])).toFixed(1) + '%';
      t.appendChild(bar);
      li.appendChild(n); li.appendChild(t);
      li.appendChild(el('b', '', by ? each : bil(c[0])));
      li.appendChild(el('small', 'x', by ? bil(c[0]) + ' in total for ' + who : each + ' each for ' + who));
      list.appendChild(li);
    });
    document.getElementById('drug-t').textContent = 'Top 15 Part ' + (part ? 'B' : 'D') + ' drugs by ' + (by ? 'cost per patient' : 'total cost') + ', ' + D.years[year];
  }
  function group(id, set) {
    var buttons = Array.prototype.slice.call(document.getElementById(id).children);
    buttons.forEach(function (b, i) {
      b.addEventListener('click', function () {
        buttons.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        set(i);
        draw();
      });
    });
  }
  group('drug-by', function (i) { by = i; });
  group('drug-part', function (i) { part = i; });
  group('drug-year', function (i) { year = i; });
  Array.prototype.forEach.call(root.querySelectorAll('.seg, .drug-pick'), function (e) { e.hidden = false; });
  root.classList.add('js');
  draw();
})();
