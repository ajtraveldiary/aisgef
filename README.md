# AISGEF Website

A bilingual (English and Hindi) organization website built with **Astro** and hosted on **Cloudflare Workers**. Content is stored in **D1** and files in **R2**. See [PLAN.md](PLAN.md) for the full roadmap.

- Live (preview): https://aisgef.workdesk.workers.dev
- Health check: https://aisgef.workdesk.workers.dev/api/health

## Run locally

```sh
npm install
npm run db:migrate:local   # set up the local D1 database
npm run dev                # http://localhost:4321
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server, with D1 and R2 emulated locally |
| `npm run build` | Production build into `dist/` |
| `npm run deploy` | Build and deploy to Cloudflare Workers |
| `npm run db:migrate:local` | Apply `migrations/` to the local database |
| `npm run db:migrate:remote` | Apply `migrations/` to the live database |
| `npm run generate-types` | Regenerate binding types after editing `wrangler.jsonc` |

## Cloudflare resources

| Binding | Resource |
|---|---|
| `DB` | D1 database `aisgef-db` |
| `MEDIA` | R2 bucket `aisgef-media` |
| `SESSION` | KV namespace `aisgef-session` (created automatically by the Astro adapter) |
| `IMAGES` | Cloudflare Images (image resizing) |

## Notes

- `package.json` has an `overrides` entry pinning `@babel/types` to `7.29.15`. It works around a broken Babel release from 2026-12-02. Remove it once `npm install` works without it.
- The custom domain (GoDaddy) is connected only at go-live (Phase 6). Until then, use the workers.dev address.
