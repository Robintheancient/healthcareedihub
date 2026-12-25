// Contact form and training inquiry form: send to Formspree in the background and show the thank-you on this page.
// Without JavaScript the form still posts normally (Formspree's own page).
(function () {
  // /contact/?topic=corporate-training opens with that topic picked.
  var topic = new URLSearchParams(location.search).get('topic'), pick = document.getElementById('c-topic');
  if (topic && pick) Array.prototype.forEach.call(pick.options, function (o) {
    if (o.text.toLowerCase().replace(/ /g, '-') === topic) pick.value = o.value;
  });
  var form = document.getElementById('contact-form');
  var sent = document.getElementById('contact-sent');
  var err = document.getElementById('contact-error');
  if (!form || !sent || !err || !window.fetch || !window.FormData) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    err.hidden = true;
    // Several ticked boxes with one name (training topics) go out as one readable line.
    var data = new FormData(form);
    Array.from(new Set(data.keys())).forEach(function (k) {
      var all = data.getAll(k);
      if (all.length > 1) data.set(k, all.join('; '));
    });
    fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (r.ok) {
          form.hidden = true;
          document.querySelectorAll('.contact-intro').forEach(function (el) { el.hidden = true; });
          sent.hidden = false; sent.focus();
          // ga.js counts this. Only the fact that a form was sent, never what is in it. A filled _gotcha is a bot.
          if (!data.get('_gotcha')) document.dispatchEvent(new Event('form-sent'));
          return;
        }
        return r.json().then(function (d) {
          var msg = d && d.errors && d.errors.length ? d.errors.map(function (x) { return x.message; }).join(' ') : '';
          throw new Error(msg);
        });
      })
      .catch(function (x) {
        btn.disabled = false;
        err.textContent = 'Sorry, the message did not send. ' + (x && x.message ? x.message + ' ' : '') + 'Please try again in a minute.';
        err.hidden = false;
      });
  });
})();
