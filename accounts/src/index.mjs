// Lambda entry point: connects the handler to DynamoDB, S3, Parameter Store and Google.
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { createApp } from './app.mjs';
import { createGoogle } from './google.mjs';
import { createPremium } from './premium.mjs';
import { createStore } from './store.mjs';
import { TERMS_VERSION } from './terms.mjs';

const env = process.env;
const ssm = new SSMClient({});
let secret;
async function getClientSecret() {
  secret ??= (await ssm.send(new GetParameterCommand({ Name: env.GOOGLE_SECRET_PARAM, WithDecryption: true }))).Parameter.Value;
  return secret;
}

export const handler = createApp({
  config: { siteOrigin: env.SITE_ORIGIN, apiOrigin: env.API_ORIGIN, cookieDomain: env.COOKIE_DOMAIN, termsVersion: TERMS_VERSION },
  store: createStore({ membersTable: env.MEMBERS_TABLE, sessionsTable: env.SESSIONS_TABLE }),
  google: createGoogle({ clientId: env.GOOGLE_CLIENT_ID, getClientSecret }),
  premium: createPremium({ bucket: env.PREMIUM_BUCKET }),
});
