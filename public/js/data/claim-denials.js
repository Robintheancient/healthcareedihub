// /research/data/marketplace-claim-denials/: year, state and insurer filters. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('denials-data');
  if (!src) return;
  var D = JSON.parse(src.textContent), root = document.getElementById('denials');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var seg = all('.seg button'), bars = all('.den-yrs li'), list = $('den-list'), pick = $('den-state'), find = $('den-find');
  var year = D.years.length - 1, ODD = 80;   // a rate above this is shown, but flagged as a likely reporting error
  function rate(v) { return 100 * v[1] / v[0]; }
  function pct(v) { return v.toFixed(1) + '%'; }
  function sum(rows, y) {
    return rows.reduce(function (n, r) { var v = r[2][y]; return v ? [n[0] + v[0], n[1] + v[1]] : n; }, [0, 0]);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function draw() {
    var st = pick.value, q = find.value.trim().toLowerCase(), y = D.years[year];
    var rows = D.insurers.filter(function (r) { return (!st || r[0] === st) && (!q || r[1].toLowerCase().indexOf(q) >= 0); });
    var where = st ? D.names[st] : 'All HealthCare.gov states', items, avg = rate(sum(D.insurers, year));
    if (st || q) {
      items = rows.filter(function (r) { return r[2][year]; }).map(function (r) { return { name: r[1], sub: st ? '' : D.names[r[0]], v: r[2][year] }; });
    } else {
      items = Object.keys(D.names).map(function (c) {
        return { name: D.names[c], code: c, v: sum(D.insurers.filter(function (r) { return r[0] === c; }), year) };
      }).filter(function (s) { return s.v[0]; });
    }
    items.sort(function (a, b) { return rate(b.v) - rate(a.v); });
    var top = items.reduce(function (n, s) { var r = rate(s.v); return r > ODD ? n : Math.max(n, r); }, 30), odd = false;
    list.textContent = '';
    items.forEach(function (s) {
      var li = el('li'), name = el(s.code ? 'button' : 'span', 'n', s.name), track = el('span', 't'), bar = el('i'), r = rate(s.v);
      if (s.code) { name.type = 'button'; name.addEventListener('click', function () { pick.value = s.code; draw(); pick.focus(); }); }
      if (s.sub) name.appendChild(el('small', '', s.sub));
      if (r > ODD) { odd = true; li.className = 'odd'; }
      bar.style.width = Math.min(100, 100 * r / top).toFixed(1) + '%';
      track.appendChild(bar); li.appendChild(name); li.appendChild(track);
      li.appendChild(el('b', '', pct(r) + (r > ODD ? '*' : '')));
      list.appendChild(li);
    });
    list.style.setProperty('--avg', (avg / top).toFixed(4));
    list.scrollTop = 0;
    var t = sum(rows, year), none = !t[0];
    $('den-w').textContent = (q ? 'Insurers matching “' + find.value.trim() + '”, ' + (st ? where + ', ' : '') : where + ', ') + y;
    $('den-v').textContent = none ? 'No data' : pct(rate(t));
    $('den-u').textContent = none ? 'for this choice in ' + y : 'of in-network claims denied';
    $('den-r').textContent = none ? 'n/a' : t[0].toLocaleString('en-US');
    $('den-d').textContent = none ? 'n/a' : t[1].toLocaleString('en-US');
    var trend = D.years.map(function (_, n) { var v = sum(rows, n); return v[0] ? rate(v) : null; });
    var high = Math.max.apply(null, trend.concat(30));
    bars.forEach(function (b, n) {
      b.className = n === year ? 'on' : '';
      b.children[0].textContent = trend[n] === null ? 'n/a' : pct(trend[n]);
      b.children[1].style.height = Math.round(48 * (trend[n] || 0) / high) + 'px';
    });
    $('den-t').textContent = items.length + (st || q ? ' insurer' : ' state') + (items.length === 1 ? '' : 's, highest denial rate first');
    $('den-k').textContent = 'Average for all HealthCare.gov states: ' + pct(avg);
    var note = $('den-note');
    note.hidden = !odd && !none;
    note.textContent = none ? 'No insurer here reported more than 1,000 in-network claims for ' + y + '. Try another year, or a shorter name.'
      : '* Shown as CMS published it, with the bar cut short. It is far out of line with this insurer’s earlier years and may be a reporting error.';
  }
  seg.forEach(function (b, n) {
    b.addEventListener('click', function () {
      year = n;
      seg.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      draw();
    });
  });
  pick.addEventListener('change', draw);
  find.addEventListener('input', draw);
  all('.seg, .den-pick').forEach(function (e) { e.hidden = false; });
  root.classList.add('js');
  draw();
})();
