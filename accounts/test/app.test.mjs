import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from 'jose';
import { createApp, safeReturnPath, sha256 } from '../src/app.mjs';
import { createGoogle } from '../src/google.mjs';

const SITE = 'https://healthcareedihub.com';
const API = 'https://api.healthcareedihub.com';
const PROFILE = { sub: 'g-1', email: 'jane.example@gmail.com', email_verified: true, name: 'Jane Example' };
const CATALOG = [
  { id: 'guide-834', section: 'library', title: '834 guide', summary: 's', format: 'PDF', key: 'library/834.pdf', access: 'member' },
  { id: 'paid-lab', section: 'library', title: 'Paid lab', summary: 's', format: 'ZIP', key: 'library/lab.zip', access: 'paid' },
  { id: 'no-access-field', section: 'library', title: 'Oops', summary: 's', format: 'ZIP', key: 'library/oops.zip' },
  { id: 'course-1', section: 'courses', title: 'Course', summary: 's', format: 'Video', key: 'courses/1.mp4', access: 'member' },
];

function setup({ profile = PROFILE, exchange } = {}) {
  const members = new Map(), sessions = new Map(), calls = [];
  const clock = { now: new Date('2027-01-05T12:00:00Z') };
  const store = {
    getMember: async (id) => members.get(id),
    getSession: async (id) => sessions.get(id),
    putSession: async (s) => { sessions.set(s.sessionId, s); },
    deleteSession: async (id) => { sessions.delete(id); },
    deleteMember: async (id) => { members.delete(id); },
    saveSignIn: async ({ memberId, email, name, at, signUpPage, termsVersion }) => {
      const m = { createdAt: at, signUpPage, ...members.get(memberId), memberId, email, name, lastSignInAt: at, termsVersion };
      members.set(memberId, m);
      return m;
    },
  };
  const google = {
    authUrl: (a) => `https://google.test/?${new URLSearchParams({ state: a.state, challenge: a.codeChallenge })}`,
    exchange: exchange ?? (async (a) => { calls.push(a); return profile; }),
  };
  const premium = { catalog: async () => CATALOG, link: async (key) => `https://bucket.test/${key}?signed` };
  const app = createApp({
    config: { siteOrigin: SITE, apiOrigin: API, cookieDomain: 'healthcareedihub.com', termsVersion: 't1' },
    store, google, premium, now: () => clock.now,
  });
  const send = (method, url, { cookies = [], origin } = {}) => {
    const u = new URL(url, API);
    return app({
      rawPath: u.pathname, cookies, headers: origin ? { origin } : {},
      queryStringParameters: Object.fromEntries(u.searchParams), requestContext: { http: { method } },
    });
  };
  const jar = (res, name) => res.cookies.find((c) => c.startsWith(`${name}=`)).split(';')[0];
  const signIn = async (path = '/library/') => {
    const start = await send('GET', `/auth/google?return=${encodeURIComponent(path)}`);
    const state = new URL(start.headers.location).searchParams.get('state');
    const res = await send('GET', `/auth/callback?code=c&state=${state}`, { cookies: [jar(start, '__Host-login')] });
    return { res, start, session: jar(res, '__Host-session') };
  };
  return { send, jar, signIn, members, sessions, calls, clock };
}

test('first sign-in saves the member, sets a safe session cookie and returns to the page', async () => {
  const t = setup();
  const { res, start, session } = await t.signIn('/courses/');
  assert.equal(res.statusCode, 302);
  assert.equal(res.headers.location, `${SITE}/courses/`);
  const m = t.members.get('g-1');
  assert.deepEqual([m.email, m.name, m.signUpPage, m.termsVersion], ['jane.example@gmail.com', 'Jane Example', '/courses/', 't1']);
  const cookie = res.cookies.find((c) => c.startsWith('__Host-session='));
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']) assert.ok(cookie.includes(flag), flag);
  // Only a hash of the session token is stored.
  assert.ok(t.sessions.has(sha256(session.split('=')[1])));
  assert.ok(!t.sessions.has(session.split('=')[1]));
  // The PKCE challenge sent to Google matches the verifier used in the exchange.
  assert.equal(new URL(start.headers.location).searchParams.get('challenge'), sha256(t.calls[0].verifier));
  const me = await t.send('GET', '/me', { cookies: [session] });
  assert.deepEqual(JSON.parse(me.body), { name: 'Jane Example', email: 'jane.example@gmail.com', memberSince: '2027-01-05T12:00:00.000Z' });
});

test('signing in again keeps the original sign-up date', async () => {
  const t = setup();
  await t.signIn();
  t.clock.now = new Date('2027-02-01T00:00:00Z');
  await t.signIn();
  assert.equal(t.members.size, 1);
  assert.equal(t.members.get('g-1').createdAt, '2027-01-05T12:00:00.000Z');
});

test('callback is refused when the state is wrong, missing or from another browser', async () => {
  const t = setup();
  const start = await t.send('GET', '/auth/google');
  const cookie = t.jar(start, '__Host-login');
  for (const [url, cookies] of [
    ['/auth/callback?code=c&state=wrong', [cookie]],
    ['/auth/callback?code=c', [cookie]],
    ['/auth/callback?code=c&state=x', []],
    ['/auth/callback?code=c', ['__Host-login=e30']],   // "{}"
    ['/auth/callback?code=c&state=x', ['__Host-login=garbage']],
  ]) {
    const res = await t.send('GET', url, { cookies });
    assert.equal(res.headers.location, `${SITE}/sign-in/?error=expired`, url);
  }
  assert.equal(t.members.size, 0);
});

test('cancelled, failed and unverified sign-ins create nothing', async () => {
  const t = setup();
  const start = await t.send('GET', '/auth/google');
  const state = new URL(start.headers.location).searchParams.get('state');
  const res = await t.send('GET', `/auth/callback?error=access_denied&state=${state}`, { cookies: [t.jar(start, '__Host-login')] });
  assert.match(res.headers.location, /error=cancelled$/);

  for (const [opts, code] of [
    [{ exchange: async () => { throw new Error('bad'); } }, 'failed'],
    [{ profile: { ...PROFILE, email_verified: false } }, 'unverified'],
  ]) {
    const s = setup(opts);
    const a = await s.send('GET', '/auth/google');
    const st = new URL(a.headers.location).searchParams.get('state');
    const r = await s.send('GET', `/auth/callback?code=c&state=${st}`, { cookies: [s.jar(a, '__Host-login')] });
    assert.match(r.headers.location, new RegExp(`error=${code}$`));
    assert.equal(s.members.size, 0);
  }
});

test('only gmail.com addresses can join', async () => {
  const attempt = async (email) => {
    const t = setup({ profile: { ...PROFILE, email } });
    const { headers } = await (async () => {
      const start = await t.send('GET', '/auth/google');
      const state = new URL(start.headers.location).searchParams.get('state');
      return t.send('GET', `/auth/callback?code=c&state=${state}`, { cookies: [t.jar(start, '__Host-login')] });
    })();
    return { location: headers.location, saved: t.members.size, sessions: t.sessions.size };
  };
  for (const email of ['jane@payer.com', 'jane@gmail.com.evil.com', 'jane@notgmail.com', 'gmail.com@payer.com']) {
    assert.deepEqual(await attempt(email), { location: `${SITE}/sign-in/?error=gmail_only`, saved: 0, sessions: 0 }, email);
  }
  assert.deepEqual(await attempt('Jane@Gmail.com'), { location: `${SITE}/library/`, saved: 1, sessions: 1 });
});

test('return path cannot leave the site', () => {
  for (const bad of ['//evil.com/', 'https://evil.com/', '/\\evil.com/', '/a/?x=1', 'library/', '/@evil.com', '', undefined]) assert.equal(safeReturnPath(bad), '/library/', String(bad));
  for (const ok of ['/', '/courses/', '/free/quiz/']) assert.equal(safeReturnPath(ok), ok);
});

test('premium list and files need a session, and only member titles open', async () => {
  const t = setup();
  assert.equal((await t.send('GET', '/premium?section=library')).statusCode, 401);
  const anon = await t.send('GET', '/premium/guide-834');
  assert.equal(anon.headers.location, `${SITE}/sign-in/?return=%2Flibrary%2F`);

  const { session } = await t.signIn();
  const as = { cookies: [session] };
  const list = JSON.parse((await t.send('GET', '/premium?section=library', as)).body);
  assert.deepEqual(list.items, [{ id: 'guide-834', title: '834 guide', summary: 's', format: 'PDF' }]);
  assert.equal((await t.send('GET', '/premium/guide-834', as)).headers.location, 'https://bucket.test/library/834.pdf?signed');
  for (const id of ['paid-lab', 'no-access-field', 'unknown']) assert.equal((await t.send('GET', `/premium/${id}`, as)).headers.location, `${SITE}/library/`);
});

test('expired and made-up sessions are signed out', async () => {
  const t = setup();
  const { session } = await t.signIn();
  assert.equal((await t.send('GET', '/me', { cookies: ['__Host-session=made-up'] })).statusCode, 401);
  t.clock.now = new Date('2027-02-05T12:00:01Z');
  assert.equal((await t.send('GET', '/me', { cookies: [session] })).statusCode, 401);
});

test('sign out ends the session on the server', async () => {
  const t = setup();
  const { session } = await t.signIn();
  assert.equal((await t.send('POST', '/sign-out', { cookies: [session], origin: SITE })).statusCode, 200);
  assert.equal((await t.send('GET', '/me', { cookies: [session] })).statusCode, 401);
});

test('deleting the account removes the member and ends sessions on every device, even after registering again', async () => {
  const t = setup();
  const phone = (await t.signIn()).session;
  const laptop = (await t.signIn()).session;
  assert.equal((await t.send('POST', '/delete-account', { cookies: [laptop], origin: SITE })).statusCode, 200);
  assert.equal(t.members.size, 0);
  assert.equal((await t.send('GET', '/me', { cookies: [phone] })).statusCode, 401);
  t.clock.now = new Date('2027-01-06T12:00:00Z');
  await t.signIn();
  assert.equal((await t.send('GET', '/me', { cookies: [phone] })).statusCode, 401);
});

test('changes from another origin are refused', async () => {
  const t = setup();
  const { session } = await t.signIn();
  for (const origin of [undefined, 'https://evil.com', 'null']) {
    assert.equal((await t.send('POST', '/delete-account', { cookies: [session], origin })).statusCode, 403);
  }
  assert.equal(t.members.size, 1);
});

test('a storage failure shows the sign-in page, not a raw error', async () => {
  const t = setup({ profile: { get email() { throw new Error('boom'); } } });
  const start = await t.send('GET', '/auth/google');
  const state = new URL(start.headers.location).searchParams.get('state');
  const res = await t.send('GET', `/auth/callback?code=c&state=${state}`, { cookies: [t.jar(start, '__Host-login')] });
  assert.match(res.headers.location, /error=failed$/);
});

test('Google ID token: signature, audience, issuer, expiry and nonce are all checked', async () => {
  const good = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(good.publicKey)), alg: 'RS256', kid: 'k' }] });
  const sign = ({ key = good.privateKey, iss = 'https://accounts.google.com', aud = 'client', exp = '5m', nonce = 'n' } = {}) =>
    new SignJWT({ email: 'a@example.com', email_verified: true, nonce }).setProtectedHeader({ alg: 'RS256', kid: 'k' })
      .setSubject('1').setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(key);
  const run = async (idToken) => {
    let sent;
    const g = createGoogle({
      clientId: 'client', getClientSecret: async () => 'shh', keys,
      fetch: async (url, init) => { sent = init.body; return Response.json({ id_token: idToken }); },
    });
    const claims = await g.exchange({ code: 'c', verifier: 'v', nonce: 'n', redirectUri: 'r' });
    return { claims, sent };
  };
  const { claims, sent } = await run(await sign());
  assert.equal(claims.sub, '1');
  assert.equal(sent.get('code_verifier'), 'v');
  for (const bad of [{ key: other.privateKey }, { iss: 'https://evil.com' }, { aud: 'someone-else' }, { exp: Math.floor(Date.now() / 1000) - 60 }, { nonce: 'replayed' }]) {
    await assert.rejects(run(await sign(bad)), undefined, JSON.stringify(Object.keys(bad)));
  }
});
