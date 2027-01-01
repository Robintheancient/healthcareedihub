# Member accounts

Google is the only way to register or sign in, and only `@gmail.com` addresses are accepted (checked in `src/app.mjs`). The website stays on GitHub Pages; this small service runs on AWS at `api.healthcareedihub.com`.

```text
Reader > "Continue with Google" > api.healthcareedihub.com (Lambda) > Google > back to the site, signed in
                                        |
                                        +-- DynamoDB healthcareedihub-members    who joined
                                        +-- DynamoDB healthcareedihub-sessions   who is signed in (expires after 30 days)
                                        +-- S3 healthcareedihub-premium-<acct>   private files, opened by 5-minute links
```

| File | What |
|---|---|
| `template.yaml` | Everything in AWS, as one CloudFormation stack |
| `src/app.mjs` | Routes, sessions and the rule for who may open what (`canOpen`) |
| `src/google.mjs` | Talks to Google and checks the ID token |
| `src/store.mjs` | Database calls. Replace only this file to change databases |
| `src/premium.mjs` | Catalog and download links |

`npm ci && npm test` runs the tests without AWS or Google.

## What is stored per member

`memberId` (Google's ID for the account), `email`, `name`, `createdAt`, `lastSignInAt`, `signInCount`, `signUpPage`, `termsVersion`. No passwords, Google tokens, photos or IP addresses. To see members: AWS console > DynamoDB > Explore items > `healthcareedihub-members`.

## Set up once

1. **Google Cloud console** (console.cloud.google.com), new project `HealthcareEDIHub`, then Google Auth Platform:
   - Branding: app name `HealthcareEDIHub`, home page `https://healthcareedihub.com/`, privacy policy `https://healthcareedihub.com/privacy/`, terms `https://healthcareedihub.com/terms/`, authorized domain `healthcareedihub.com`.
   - Audience: External, then **Publish app**.
   - Data access: only `openid`, `userinfo.email`, `userinfo.profile`.
   - Clients > Create > Web application, authorized redirect URI `https://api.healthcareedihub.com/auth/callback`. Copy the client ID and client secret.
2. **AWS console, region us-east-1**, Systems Manager > Parameter Store > Create parameter: name `/healthcareedihub/google-client-secret`, type **SecureString**, value = the client secret. Never put the secret in GitHub, email or chat.
3. **CloudFormation > Create stack**, upload `template.yaml`, stack name `healthcareedihub-accounts`. Pick the hosted zone, paste the client ID and an alert email. Set `CreateGitHubProvider` to `no` if IAM > Identity providers already lists `token.actions.githubusercontent.com`. When the stack is complete, turn on deletion protection from CloudShell: `aws dynamodb update-table --region us-east-1 --table-name healthcareedihub-members --deletion-protection-enabled`.
4. **GitHub** > repo Settings > Secrets and variables > Actions > Variables: `AWS_ACCOUNTS_ROLE_ARN` = the stack's `DeployRoleArn` output. Then Actions > Accounts service > Run workflow.
5. Open `https://api.healthcareedihub.com/me`. `{"error":"signed_out"}` means it works.
6. Set `accountsApi: 'https://api.healthcareedihub.com'` and today's date in `privacyUpdated` and `termsUpdated` in `src/config.ts`, and merge. `TERMS_VERSION` in `src/terms.mjs` must match `termsUpdated`; the site build check fails if it does not.

Google shows the domain instead of the app name until the brand is verified, which needs the domain verified in Google Search Console. Sign-in works either way.

## Publish a premium file

Upload the file to the premium bucket, then upload `catalog.json` to the top of the bucket:

```json
[
  {
    "id": "834-field-guide",
    "section": "library",
    "title": "834 field guide",
    "summary": "Two-page printable guide.",
    "format": "PDF",
    "key": "library/834-field-guide.pdf",
    "access": "member"
  }
]
```

`id` uses lowercase letters, digits and hyphens. `section` is `library` or `courses`. Only `"access": "member"` opens for signed-in members; any other value stays hidden, so paid titles cannot open by accident before payment exists.

## Changing things

Code changes deploy from `main`. The deploy role can only replace this function's code. Changes to `template.yaml` are applied by hand in CloudFormation. When the terms change, update `TERMS_VERSION` in `accounts/src/terms.mjs` and `termsUpdated` in the site's `src/config.ts` together.
