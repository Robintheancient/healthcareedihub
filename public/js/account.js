// Member accounts: header link, /sign-in/, /account/ and the member lists on /library/ and /courses/.
// The sign-in cookie itself is HttpOnly; this script only sees a yes/no hint cookie and what the accounts service returns.
(function () {
  var api = document.currentScript.getAttribute('data-api');
  var signedIn = /(?:^|; )hub_member=1(?:;|$)/.test(document.cookie);
  var $ = function (id) { return document.getElementById(id); };

  function call(path, method) {
    return fetch(api + path, { method: method || 'GET', credentials: 'include' }).then(function (r) {
      if (r.status === 401) return null;
      if (!r.ok) throw new Error('accounts service: ' + r.status);
      return r.json();
    });
  }
  function fill(root, values) {
    Object.keys(values).forEach(function (k) {
      root.querySelectorAll('[data-member="' + k + '"]').forEach(function (el) { el.textContent = values[k]; });
    });
  }

  if (signedIn) {
    document.querySelectorAll('[data-account-link]').forEach(function (a) {
      a.textContent = 'My account';
      a.href = a.getAttribute('data-account-href');
    });
  }

  // /sign-in/: keep the page to go back to, and explain a failed attempt.
  var err = $('sign-in-error');
  if (err) {
    var q = new URLSearchParams(location.search);
    var back = q.get('return');
    if (back) {
      document.querySelectorAll('main a[data-google]').forEach(function (a) { a.href = api + '/auth/google?return=' + encodeURIComponent(back); });
    }
    var messages = {
      cancelled: 'Sign-in was cancelled. Nothing was saved.',
      expired: 'That sign-in took too long or was opened in another tab. Please try again.',
      unverified: 'Google has not verified the email on that account. Verify it with Google or use another account.',
      gmail_only: 'Please use a Gmail account (an address ending in @gmail.com). Nothing was saved.',
      failed: 'Sign-in did not work. Please try again in a minute.'
    };
    if (q.has('error')) { err.textContent = messages[q.get('error')] || messages.failed; err.hidden = false; }
  }

  // /library/ and /courses/
  var box = $('member-items');
  if (box && signedIn) {
    var section = box.getAttribute('data-section');
    Promise.all([call('/me'), call('/premium?section=' + section)]).then(function (res) {
      if (!res[0] || !res[1]) return;   // session ended: the sign-in button stays
      fill(box, { email: res[0].email });
      var list = box.querySelector('.member-list');
      res[1].items.forEach(function (item) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = api + '/premium/' + encodeURIComponent(item.id);
        a.textContent = item.title;
        var tag = document.createElement('span');
        tag.className = 'tag a';
        tag.textContent = item.format;
        var p = document.createElement('p');
        p.textContent = item.summary;
        li.append(a, ' ', tag, p);
        list.append(li);
      });
      list.hidden = !res[1].items.length;
      box.querySelector('[data-empty]').hidden = res[1].items.length > 0;
      box.querySelector('[data-when="out"]').hidden = true;
      box.querySelector('[data-when="in"]').hidden = false;
    }).catch(function () { box.querySelector('[data-error]').hidden = false; });
  }

  // /account/
  var page = $('account');
  if (page && $('account-details')) {
    var fail = function (text) { $('account-loading').hidden = true; $('account-error').textContent = text; $('account-error').hidden = false; };
    var toSignIn = function () { location.replace(page.getAttribute('data-sign-in') + '?return=/account/'); };
    call('/me').then(function (m) {
      if (!m) return toSignIn();
      fill(page, {
        name: m.name, email: m.email,
        since: new Date(m.memberSince).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      });
      $('account-loading').hidden = true;
      $('account-details').hidden = false;
    }).catch(function () { fail('We could not load your account. Please reload the page.'); });

    $('sign-out').addEventListener('click', function () {
      call('/sign-out', 'POST').then(function () { location.href = page.getAttribute('data-home'); })
        .catch(function () { fail('Sign-out did not work. Please try again.'); });
    });
    $('delete-account').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      call('/delete-account', 'POST').then(function (r) {
        if (!r) return toSignIn();
        $('account-error').hidden = true;
        $('account-details').hidden = true;
        $('account-deleted').hidden = false;
        $('account-deleted').focus();
      }).catch(function () { btn.disabled = false; fail('Your account was not deleted. Please try again.'); });
    });
  }
})();
