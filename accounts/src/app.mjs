// Accounts service for healthcareedihub.com: Google sign-in, member record, premium downloads.
// Pure request handler. Storage, Google and the premium bucket are passed in, so tests run without AWS.
import { createHash, randomBytes } from 'node:crypto';

const SESSION_DAYS = 30;
const LOGIN_MINUTES = 10;
const SESSION_COOKIE = '__Host-session';
const LOGIN_COOKIE = '__Host-login';
const HINT_COOKIE = 'hub_member';   // readable by the site's script; only switches the header link

const token = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (s) => createHash('sha256').update(s).digest('base64url');

// Only plain paths on our own site: no scheme, host, query or "//".
export function safeReturnPath(p) {
  return typeof p === 'string' && /^\/(?:[a-z0-9-]+\/)*$/i.test(p) ? p : '/library/';
}

export function createApp({ config, store, google, premium, now = () => new Date() }) {
  const { siteOrigin, apiOrigin, cookieDomain, termsVersion } = config;

  const hostCookie = (name, value, maxAge) => `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`;
  const hint = (value, maxAge) => `${HINT_COOKIE}=${value}; Domain=${cookieDomain}; Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax`;
  const signedOut = [hostCookie(SESSION_COOKIE, '', 0), hint('', 0)];

  const baseHeaders = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'strict-transport-security': 'max-age=31536000',
    'x-content-type-options': 'nosniff',
  };
  const cors = { 'access-control-allow-origin': siteOrigin, 'access-control-allow-credentials': 'true', vary: 'Origin' };
  const json = (statusCode, body, cookies) => ({
    statusCode,
    headers: { ...baseHeaders, ...cors, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ...(cookies && { cookies }),
  });
  const redirect = (location, cookies) => ({ statusCode: 302, headers: { ...baseHeaders, location }, body: '', ...(cookies && { cookies }) });
  const signInPage = (params) => `${siteOrigin}/sign-in/?${new URLSearchParams(params)}`;

  function readCookies(event) {
    const out = {};
    for (const c of event.cookies ?? []) {
      const i = c.indexOf('=');
      if (i > 0) out[c.slice(0, i).trim()] = c.slice(i + 1);
    }
    return out;
  }

  async function currentMember(event) {
    const raw = readCookies(event)[SESSION_COOKIE];
    if (!raw) return null;
    const session = await store.getSession(sha256(raw));
    // DynamoDB removes expired rows with a delay, so the expiry is checked here too.
    if (!session || session.expiresAt <= now().getTime() / 1000) return null;
    const member = await store.getMember(session.memberId);
    // A session belongs to one registration: deleting the account ends every session, even if the person registers again.
    return member && member.createdAt === session.memberSince ? member : null;
  }

  async function startSignIn(event) {
    const login = { state: token(), nonce: token(), verifier: token(48), path: safeReturnPath(event.queryStringParameters?.return) };
    const url = google.authUrl({
      state: login.state,
      nonce: login.nonce,
      codeChallenge: sha256(login.verifier),
      redirectUri: `${apiOrigin}/auth/callback`,
    });
    const value = Buffer.from(JSON.stringify(login)).toString('base64url');
    return redirect(url, [hostCookie(LOGIN_COOKIE, value, LOGIN_MINUTES * 60)]);
  }

  async function finishSignIn(event) {
    const q = event.queryStringParameters ?? {};
    const clearLogin = hostCookie(LOGIN_COOKIE, '', 0);
    let login;
    try {
      login = JSON.parse(Buffer.from(readCookies(event)[LOGIN_COOKIE] ?? '', 'base64url').toString());
    } catch {
      return redirect(signInPage({ error: 'expired' }), [clearLogin]);
    }
    if (!login.state || q.state !== login.state) return redirect(signInPage({ error: 'expired' }), [clearLogin]);
    if (q.error || !q.code) return redirect(signInPage({ error: q.error === 'access_denied' ? 'cancelled' : 'failed' }), [clearLogin]);

    let profile;
    try {
      profile = await google.exchange({ code: q.code, verifier: login.verifier, nonce: login.nonce, redirectUri: `${apiOrigin}/auth/callback` });
    } catch (err) {
      console.error('google exchange failed:', err.code ?? err.name, err.message);
      return redirect(signInPage({ error: 'failed' }), [clearLogin]);
    }
    if (!profile.email || profile.email_verified !== true) return redirect(signInPage({ error: 'unverified' }), [clearLogin]);
    // Only Gmail addresses may join (Mohan, 2026-12-22). Work and other addresses on Google accounts are refused.
    if (!profile.email.toLowerCase().endsWith('@gmail.com')) return redirect(signInPage({ error: 'gmail_only' }), [clearLogin]);

    const at = now();
    const path = safeReturnPath(login.path);
    const member = await store.saveSignIn({
      memberId: profile.sub,
      email: profile.email,
      name: profile.name ?? '',
      at: at.toISOString(),
      signUpPage: path,
      termsVersion,
    });
    const raw = token();
    const maxAge = SESSION_DAYS * 86400;
    await store.putSession({
      sessionId: sha256(raw),
      memberId: member.memberId,
      memberSince: member.createdAt,
      expiresAt: Math.floor(at.getTime() / 1000) + maxAge,
    });
    return redirect(siteOrigin + path, [clearLogin, hostCookie(SESSION_COOKIE, raw, maxAge), hint('1', maxAge)]);
  }

  async function me(event) {
    const m = await currentMember(event);
    if (!m) return json(401, { error: 'signed_out' }, signedOut);
    return json(200, { name: m.name, email: m.email, memberSince: m.createdAt });
  }

  async function signOut(event) {
    const raw = readCookies(event)[SESSION_COOKIE];
    if (raw) await store.deleteSession(sha256(raw));
    return json(200, { ok: true }, signedOut);
  }

  async function deleteAccount(event) {
    const m = await currentMember(event);
    if (!m) return json(401, { error: 'signed_out' }, signedOut);
    await store.deleteMember(m.memberId);
    await store.deleteSession(sha256(readCookies(event)[SESSION_COOKIE]));
    return json(200, { ok: true }, signedOut);
  }

  // The one place that decides who may open what. Titles are shown only when marked "member";
  // anything else (for example a future "paid") stays closed until a rule is added here.
  const canOpen = (member, item) => Boolean(member) && item.access === 'member';

  async function listPremium(event) {
    const m = await currentMember(event);
    if (!m) return json(401, { error: 'signed_out' }, signedOut);
    const section = event.queryStringParameters?.section;
    const items = (await premium.catalog()).filter((i) => i.section === section && canOpen(m, i));
    return json(200, { items: items.map(({ id, title, summary, format }) => ({ id, title, summary, format })) });
  }

  async function openPremium(event, id) {
    const item = (await premium.catalog()).find((i) => i.id === id);
    const back = item?.section === 'courses' ? '/courses/' : '/library/';
    const m = await currentMember(event);
    if (!m) return redirect(signInPage({ return: back }), signedOut);
    if (!item || !canOpen(m, item)) return redirect(siteOrigin + back);
    return redirect(await premium.link(item.key));
  }

  async function route(event) {
    const method = event.requestContext.http.method;
    const path = event.rawPath;
    // Changes need our own page as the sender; SameSite cookies are the second lock.
    if (method === 'POST' && event.headers?.origin !== siteOrigin) return json(403, { error: 'forbidden' });
    const item = /^\/premium\/([a-z0-9-]+)$/.exec(path);
    switch (`${method} ${path}`) {
      case 'GET /auth/google': return startSignIn(event);
      case 'GET /auth/callback': return finishSignIn(event);
      case 'GET /me': return me(event);
      case 'GET /premium': return listPremium(event);
      case 'POST /sign-out': return signOut(event);
      case 'POST /delete-account': return deleteAccount(event);
    }
    if (method === 'GET' && item) return openPremium(event, item[1]);
    return json(404, { error: 'not_found' });
  }

  return async function handle(event) {
    try {
      return await route(event);
    } catch (err) {
      // Log the error type only: no names, emails or tokens in the logs.
      console.error('request failed:', event.rawPath, err.name);
      const opensAsPage = /^\/(auth|premium)\/./.test(event.rawPath);
      return opensAsPage ? redirect(signInPage({ error: 'failed' })) : json(500, { error: 'server' });
    }
  };
}
