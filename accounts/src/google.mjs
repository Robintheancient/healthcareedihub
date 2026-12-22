// Google sign-in (OpenID Connect authorization code flow with PKCE).
import { createRemoteJWKSet, jwtVerify } from 'jose';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export function createGoogle({ clientId, getClientSecret, fetch = globalThis.fetch, keys = createRemoteJWKSet(new URL(KEYS_URL)) }) {
  return {
    authUrl({ state, nonce, codeChallenge, redirectUri }) {
      return `${AUTH_URL}?${new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      })}`;
    },

    // Swap the one-time code for an ID token and return its verified claims. Google's tokens are not kept.
    async exchange({ code, verifier, nonce, redirectUri }) {
      const res = await fetch(TOKEN_URL, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: await getClientSecret(),
          code,
          code_verifier: verifier,
          redirect_uri: redirectUri,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`token endpoint returned ${res.status}`);
      const { id_token: idToken } = await res.json();
      const { payload } = await jwtVerify(idToken, keys, { issuer: ISSUERS, audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'nonce'] });
      if (payload.nonce !== nonce) throw new Error('nonce mismatch');
      return payload;
    },
  };
}
