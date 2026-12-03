# Admin login setup (Google sign-in through Cloudflare Access)

The admin area lives at `https://aisgef.workdesk.workers.dev/admin`. Cloudflare Access sits in front of it: visitors to `/admin` are sent to a Google sign-in page, and only the email addresses you list get through. The Worker then checks Access's signed token on every request, so even a mistake in the Access settings can't let a stranger in.

Until steps 1 to 5 are done and deployed, `/admin` shows "Admin login is not set up yet." to everyone. That is on purpose.

You need: the Cloudflare account that owns the `aisgef` Worker, and a Google account that can create projects in Google Cloud.

---

## 1. Find your Zero Trust team domain

1. In the Cloudflare dashboard, open **Zero Trust**. If it's your first time, pick a team name and the Free plan (up to 50 users, which covers the admins).
2. Go to **Settings → Custom pages** (or **Settings → General**, depending on the dashboard version) and note the **Team domain**. It looks like `yourteam.cloudflareaccess.com`.

## 2. Create a Google OAuth client

1. Go to <https://console.cloud.google.com/> and create a project, for example "AISGEF admin login".
2. **APIs & Services → OAuth consent screen**: choose **External**, enter the app name ("AISGEF admin"), a support email and a developer email. You don't need to add scopes. Leave it in **Testing** mode only if every admin is added as a test user; otherwise **Publish app** (sign-in uses only the basic email and profile, so Google doesn't need to review it).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorised JavaScript origins: `https://yourteam.cloudflareaccess.com`
   - Authorised redirect URIs: `https://yourteam.cloudflareaccess.com/cdn-cgi/access/callback`
4. Copy the **Client ID** and **Client secret**. Keep the secret private; don't paste it into chat or into this repository.

## 3. Add Google as a login method in Zero Trust

1. **Zero Trust → Settings → Authentication → Login methods → Add new → Google**.
2. Paste the Client ID and Client secret, save, then click **Test**. You should see your Google account details.

## 4. Create the Access application for `/admin`

1. **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Name: `AISGEF admin`. Session duration: 24 hours is a reasonable choice.
3. Add **two** public hostnames (destinations):
   - Domain `aisgef.workdesk.workers.dev`, path `admin`
   - Domain `aisgef.workdesk.workers.dev`, path `admin/*`
4. Login methods: tick **Google** only, and turn on **Instant Auth** so admins go straight to Google.
5. Add a policy:
   - Name: `Admins`
   - Action: **Allow**
   - Include → **Emails** → list each admin's Google email address.
6. Save the application.
7. Open the application again and copy the **Application Audience (AUD) Tag** (under **Overview** or **Additional settings**).

## 5. Tell the Worker about the Access app

Edit `wrangler.jsonc` and fill in the two values:

```jsonc
"vars": {
  "ACCESS_TEAM_DOMAIN": "yourteam.cloudflareaccess.com",
  "ACCESS_AUD": "the long AUD tag you copied"
},
```

Neither value is secret, so it's fine for them to be in git.

**Optional, extra safety:** also keep the admin list in the Worker, so that someone who widens the Access policy by mistake still can't get in:

```powershell
npx wrangler secret put ADMIN_EMAILS
```

When asked, enter the emails separated by commas, for example `a@gmail.com,b@gmail.com`. If you set this, remember to update it when you add or remove an admin in the Access policy.

## 6. Deploy and test

```powershell
npm run db:migrate:remote
```

```powershell
npm run deploy
```

Then open `https://aisgef.workdesk.workers.dev/admin` in a private browser window. You should be sent to Google, and after signing in with an allowed email you should see the dashboard with "Signed in as …" at the top. Try once with an email that is not on the list: Cloudflare should refuse it.

---

## Adding or removing an admin later

- **Zero Trust → Access → Applications → AISGEF admin → Policies → Admins**: edit the email list.
- If you set `ADMIN_EMAILS`, run `npx wrangler secret put ADMIN_EMAILS` again with the new list.

## When the real domain goes live (Phase 6)

Add the new domain to the same Access application (paths `admin` and `admin/*`), and add `https://<new domain>` nowhere else: the Google redirect URI stays on the team domain. The AUD tag doesn't change.

## Working on the admin locally

`npm run dev` skips the Access check and signs you in as `dev-admin@localhost`, so you can try the editor without Google. This only applies to the local dev server; deployed builds always check the token.

## If something goes wrong

| What you see on `/admin` | Meaning |
| --- | --- |
| "Admin login is not set up yet." | `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is empty in the deployed `wrangler.jsonc`. |
| "Sign in through the admin login page." | The request reached the Worker without an Access token: the Access application doesn't cover this path. Check both `admin` and `admin/*` are listed. |
| "Your login could not be verified. Sign in again." | The token doesn't match: usually a wrong AUD tag or team domain. |
| "… is not an admin of this site." | Access let the email in, but it's not in `ADMIN_EMAILS`. Add it there or remove the secret. |
