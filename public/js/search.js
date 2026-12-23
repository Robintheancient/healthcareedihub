// Site search on /search/ using Pagefind (self-hosted index in /pagefind/, no third-party calls).
(function () {
  var form = document.querySelector('form.site-search');
  if (!form) return;
  var input = document.getElementById('sq');
  var list = document.getElementById('search-results');
  var status = document.getElementById('search-status');
  var chips = document.getElementById('search-filters');
  var more = document.getElementById('search-more'), STEP = 20; // results shown at a time
  var base = form.getAttribute('data-pagefind-base') || '/pagefind/';
  var pf = null, section = '', timer = 0, seq = 0;
  var order = ['Glossary', 'Playbooks', 'Transactions', 'Research', 'Book', 'Videos', 'Tools', 'Site'];

  function load() {
    if (!pf) pf = import(base + 'pagefind.js').then(function (m) { return m.options({ excerptLength: 26 }).then(function () { return m.filters(); }).then(function () { return m; }); });
    return pf;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // Pagefind excerpts are our own page text with <mark> added; keep only <mark>.
  function safe(x) { return esc(x).replace(/&lt;(\/?)mark&gt;/g, '<$1mark>'); }

  // Question words people type ("What is the difference between a 999 and a 277CA?") would
  // otherwise all be required terms; keep only the words that carry meaning.
  var STOP = ' a an and are as at be between by can difference do does for from how i in is it my of on or the to vs versus was what when where which who why with ';
  function clean(q) {
    var w = q.toLowerCase().replace(/[?!.,;:()"']/g, ' ').split(/\s+/).filter(Boolean);
    var k = w.filter(function (x) { return STOP.indexOf(' ' + x + ' ') === -1; });
    return (k.length ? k : w).join(' ');
  }
  // Hand-picked first results (src/data/search-picks.ts), printed hidden in the page. Word order, plurals and hyphens don't matter.
  function key(q) {
    return clean(q.replace(/[-\/]/g, ' ')).split(' ').map(function (w) { return w.length > 3 && !/\d/.test(w) ? w.replace(/s$/, '') : w; }).sort().join(' ');
  }
  var picks = {};
  Array.prototype.forEach.call(document.querySelectorAll('#search-picks > li'), function (li) {
    var a = li.querySelector('a'), p = { url: a.getAttribute('href'), title: a.textContent, text: li.querySelector('p').textContent };
    li.getAttribute('data-q').split('|').forEach(function (q) { picks[key(q)] = p; });
  });
  function pickCard(p) {
    return p ? '<li class="sr-pick"><div class="sr-sec">Best match</div><a class="sr-title" href="' + esc(p.url) + '">' + esc(p.title) + '</a><p class="sr-ex">' + esc(p.text) + '</p></li>' : '';
  }
  // The excerpt repeats the heading ("277CA Claim acknowledgment. The reply..."); drop that echo.
  function defText(s) {
    var plain = s.excerpt.replace(/<\/?mark>/g, '');
    if (s.title.indexOf('.') !== -1 || plain.indexOf(s.title + '.') !== 0) return safe(s.excerpt);
    return safe(s.excerpt).replace(/^.*?\.\s*/, '');
  }
  function defCards(docs, q) {
    var toks = q.split(' ').filter(function (t) { return t.length >= 3 || /\d/.test(t); });
    var g = docs.filter(function (d) { return d.filters && d.filters.section && d.filters.section[0] === 'Glossary'; })[0];
    if (!g || !toks.length) return '';
    var hits = (g.sub_results || []).filter(function (s) {
      var t = s.title.toLowerCase(), slug = s.url.split('#')[1];
      if (!slug) return false;
      // In a longer search a single word must be the term itself: "claim rejected" is not about "Claim frequency code".
      if (toks.length > 1) return t.indexOf(q) === 0 || toks.indexOf(slug) !== -1;
      return t === toks[0] || t.indexOf(toks[0] + ' ') === 0 || t.indexOf(toks[0] + '(') === 0;
    }).slice(0, 2);
    return hits.map(function (s) {
      return '<li class="sr-def"><div class="sr-sec">Definition</div><a class="sr-title" href="' + esc(s.url) + '">' + esc(s.title) + '</a><p class="sr-ex">' + defText(s) + '</p></li>';
    }).join('');
  }

  function chipBar(counts, total) {
    var names = order.filter(function (n) { return counts[n]; });
    if (names.length < 2) { chips.hidden = true; chips.innerHTML = ''; return; }
    chips.hidden = false;
    chips.innerHTML = ['<button type="button" data-sec="" aria-pressed="' + (section === '') + '">All <span>' + total + '</span></button>']
      .concat(names.map(function (n) { return '<button type="button" data-sec="' + n + '" aria-pressed="' + (section === n) + '">' + n + ' <span>' + counts[n] + '</span></button>'; })).join('');
  }

  function cards(docs, pick) {
    return docs.filter(function (d) { return !pick || d.url.split('#')[0] !== pick.url.split('#')[0]; }).map(function (d) {
      var sec = (d.filters && d.filters.section && d.filters.section[0]) || '';
      var subs = (d.sub_results || []).filter(function (s) { return s.url !== d.url && s.title !== d.meta.title; }).slice(0, 3);
      return '<li><div class="sr-sec">' + esc(sec) + '</div><a class="sr-title" href="' + esc(d.url) + '">' + esc(d.meta.title || d.url) + '</a>' +
        '<p class="sr-ex">' + safe(d.excerpt) + '</p>' +
        (subs.length ? '<ul class="sr-subs">' + subs.map(function (s) { return '<li><a href="' + esc(s.url) + '">' + esc(s.title) + '</a> <span>' + safe(s.excerpt) + '</span></li>'; }).join('') + '</ul>' : '') + '</li>';
    }).join('');
  }

  // "Show more results": adds the next STEP to the list and moves focus to the first new one.
  function offerMore(results, from, pick, q, my) {
    more.hidden = results.length <= from;
    more.disabled = false;
    more.onclick = function () {
      more.disabled = true;
      Promise.all(results.slice(from, from + STEP).map(function (x) { return x.data(); })).then(function (docs) {
        if (my !== seq) return;
        var had = list.children.length, to = Math.min(from + STEP, results.length);
        list.insertAdjacentHTML('beforeend', cards(docs, pick));
        status.textContent = results.length + ' results' + (section ? ' in ' + section : '') + ' for “' + q + '”, ' + (to < results.length ? 'first ' + to : 'all') + ' shown.';
        offerMore(results, to, pick, q, my);
        var next = list.children[had], link = next && next.querySelector('a');
        if (link) link.focus();
      }).catch(function () { if (my === seq) { more.disabled = false; status.textContent = 'Could not load more results. Try again.'; } });
    };
  }

  function run(q, push) {
    var my = ++seq;
    more.hidden = true;
    q = q.trim();
    var qs = clean(q);
    if (push) { var url = new URL(location.href); if (q) url.searchParams.set('q', q); else url.searchParams.delete('q'); history.replaceState(null, '', url); }
    if (!q) { list.innerHTML = ''; status.textContent = ''; chips.hidden = true; return; }
    status.textContent = 'Searching…';
    load().then(function (m) {
      return Promise.all([m.search(qs), section ? m.search(qs, { filters: { section: section } }) : null, m.search(qs, { filters: { section: 'Glossary' } })]);
    }).then(function (r) {
      if (my !== seq) return;
      var all = r[0], shown = r[1] || r[0], gl = r[2];
      var counts = (all.filters && all.filters.section) || {};
      chipBar(counts, all.results.length);
      var pick = section === '' ? picks[key(q)] : null;
      if (!shown.results.length && !pick) { list.innerHTML = ''; status.textContent = 'No results for “' + q + '”. Try a transaction number such as 835, or a plain word such as denied.'; return; }
      var glP = (section === '' || section === 'Glossary') && gl.results[0] ? gl.results[0].data() : Promise.resolve(null);
      return Promise.all([glP].concat(shown.results.slice(0, STEP).map(function (x) { return x.data(); }))).then(function (all2) {
        var gdoc = all2.shift(), docs = all2;
        if (my !== seq) return;
        status.textContent = !shown.results.length ? 'Best match for “' + q + '”.' : shown.results.length + (shown.results.length === 1 ? ' result' : ' results') + (section ? ' in ' + section : '') + ' for “' + q + '”' + (shown.results.length > STEP ? ', first ' + STEP + ' shown' : '') + '.';
        list.innerHTML = pickCard(pick) + (gdoc ? defCards([gdoc], qs) : '') + cards(docs, pick);
        offerMore(shown.results, STEP, pick, q, my);
      });
    }).catch(function () { if (my === seq) status.textContent = 'Search could not load. Refresh the page and try again.'; });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); run(input.value, true); });
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(input.value, true); }, 220); });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sec]'); if (!b) return;
    section = b.getAttribute('data-sec'); run(input.value, false);
  });
  var q0 = new URLSearchParams(location.search).get('q') || '';
  input.value = q0;
  if (q0) run(q0, false); else { input.focus(); load(); }
})();
