# AISGEF Website: Build & Deploy Plan

## What we're building
A bilingual (English main, Hindi second) organization website, hosted on **Cloudflare Workers**, with a Google-login admin panel for managing all content.

**Public pages:** Home, About, History, Contact (plus any other static pages), News, Image Gallery, Video Gallery, Publications.
**Admin panel (`/admin`):** add, edit and delete News, Image albums, Videos, Publications (PDFs) and the text of static pages.

---

## Tech stack

| Part | Choice | Why |
|---|---|---|
| Framework | **Astro** (server rendering) with the `@astrojs/cloudflare` adapter | Built for content sites: fast pages, built-in English/Hindi routing, runs well on Workers |
| Styling | **Tailwind CSS** | Fast to build with, and the look is easy to change once a style is chosen |
| Interactive parts | **React islands** (admin forms, PDF reader, lightbox) | JavaScript loads only where it's needed |
| Database | **Cloudflare D1** (SQLite) | Stores news, albums, videos, publications and page text |
| File storage | **Cloudflare R2** | Holds images, PDFs and covers, with no egress fees |
| Image resizing | **Cloudflare Image Transformations** | Produces thumbnails and responsive sizes on the fly |
| Admin login | **Cloudflare Access + Google** | Only allowed Gmail/Google addresses can open `/admin`, and there are no passwords to store |
| Rich-text editor | **Tiptap** | A Word-like editor for news and static pages, with output sanitized before saving |
| PDF book reader | **PDF.js** + **page-flip** (StPageFlip) | Page-turn effect, a fullscreen button, zoom, and single-page mode on phones |
| YouTube embeds | **lite-youtube-embed** (youtube-nocookie) | Loads a thumbnail first and the player only on click, which keeps pages fast |
| Image lightbox | **PhotoSwipe** | Swipeable, zoomable full-screen photo viewer |
| Contact form spam protection | **Cloudflare Turnstile** | A free, privacy-friendly CAPTCHA alternative |
| Analytics | **Cloudflare Web Analytics** | Free and cookie-free |

---

## Content model (D1 tables)

Every text field has an English and a Hindi version (`title_en`, `title_hi`, and so on). If the Hindi version is empty, the Hindi page shows English.

- `pages`: slug, title, body (rich text), order in menu, published
- `news`: slug, title, summary, body, cover image, publish date, published / draft
- `albums`: title, description, cover, date
- `photos`: album, R2 key, caption, sort order
- `videos`: YouTube ID, title, description, category, date
- `publications`: title, description, year, cover image, PDF R2 key, page count
- `contact_messages`: name, email, message, date (viewable in admin)

Large uploads (PDFs and photos) go **directly from the browser to R2** through signed upload URLs, so file size isn't limited by the Worker.

---

## URL structure
```
/                 English home          /hi/                 Hindi home
/about            /history              /hi/about ...
/news             /news/[slug]
/gallery          /gallery/[album]
/videos
/publications     /publications/[slug]  ← book reader + fullscreen
/contact
/admin/*          ← protected by Google login (Cloudflare Access)
```

---

## Phases

### Phase 0: Setup ✅ (2026-12-02)
1. ✅ Created the project in this folder (Astro 7, Tailwind 4, React, TypeScript, Cloudflare adapter).
2. ✅ Wrangler was already logged in to the Cloudflare account.
3. ✅ Created D1 `aisgef-db` and R2 `aisgef-media`.
4. ⏳ GitHub repo `ajtraveldiary/aisgef` is set as the remote. Remaining: first push, then connect Workers Builds in the dashboard.
5. ✅ Deployed to https://aisgef.workdesk.workers.dev (EN + `/hi/` + `/api/health`).

### Phase 1: Design direction ✅ (2026-12-02)
1. ✅ Logo received: white heavy wordmark on red `#9F121B`.
2. ✅ Made three mockups (`design/mockups/`). **Chosen: A, Placard.** The current campaign is the hero, set as a bilingual placard on full red.
3. ✅ Design tokens locked in `src/styles/global.css`: Anek Latin + Anek Devanagari (self-hosted), red `#9F121B`, oxblood `#5E0A10`, marigold `#F4B41A`, white, black.

### Phase 2: Public site skeleton ✅ (2026-12-03)
1. ✅ Layout: header with menu, language switcher (EN / हिंदी), footer (built in Phase 1).
2. ✅ Static pages (About, History, Contact) read from the D1 `pages` table (`migrations/0002_pages.sql`). Placeholder text is shown in dashed yellow boxes until admins replace it.
3. ✅ English/Hindi routing (`/slug`, `/hi/slug`), translated labels, and a notice when a page has no Hindi text yet.
4. ✅ Bilingual "page not found" page with a real 404 status.

### Phase 3: Admin panel + Google login ✅ (2026-12-03)
1. ✅ Cloudflare Access with Google as the login provider protects `/admin` and `/admin/*` on workers.dev (team `abhijithpyd.cloudflareaccess.com`). Steps: `docs/ADMIN-SETUP.md`.
2. ✅ The admin email allowlist is in the Access policy `Admins`.
3. ✅ The Worker verifies the Access token on every `/admin` request (`src/lib/auth.ts`, `src/middleware.ts`) and refuses everyone until `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are set.
4. ✅ Admin dashboard with sidebar (News, Gallery, Videos, Publications, Messages marked "soon" until Phase 4).
5. ✅ Page editor: create and edit pages in English and Hindi with a rich-text editor (Tiptap); HTML is cleaned on save (`src/lib/sanitize.ts`); pages can be hidden; each save records who made it (`migrations/0003_page_editor.sql`).

### Phase 4: Content modules (one at a time, each with public page + admin screen)
1. ✅ **News** (live 2026-12-03): `/news` with 12 per page (`?page=2`), `/news/[slug]` with "More news", Hindi under `/hi/news`, homepage shows the latest 4. Admin: list, create, edit, draft/publish, delete with a confirm page. Cover photo is resized in the browser (max 1600 px, WebP), checked by its bytes on the server, stored in R2 and served from `/media/…` with a one-year cache. Responsive sizes via Image Transformations are left for Phase 5.
2. ✅ **Image gallery** (live 2026-12-03): `/gallery` (24 albums per page) and `/gallery/[slug]` with a PhotoSwipe lightbox (captions, Hindi button labels), Hindi under `/hi/gallery`, homepage shows the latest 4 albums. Admin: create album, drag-and-drop multi-photo upload (resized in the browser to 2048 px plus a 640 px thumbnail, uploaded one at a time in the chosen order), reorder by drag or arrow buttons, EN/HI captions, choose cover, delete photos, delete album with all its files. Albums appear only when published and holding at least one photo; up to 500 photos per album.
3. ✅ **Video gallery** (built 2026-12-03, `migrations/0006_videos.sql`): `/videos` (24 per page) with category filter chips (`?category=slug`), Hindi under `/hi/videos`, homepage shows the latest 3. Each video shows only its thumbnail until a visitor presses play, then the youtube-nocookie player loads in place (one video plays at a time; without JavaScript the link opens YouTube). Written in-house instead of the lite-youtube-embed package. Admin: paste any YouTube link (watch, youtu.be, Shorts, live, embed); the server checks it with YouTube's oEmbed service, fills in the title, refuses private, missing, embedding-disabled or duplicate videos, and records whether a 1280 px thumbnail exists. EN/HI title and description, date, category, draft/publish, remove with a confirm page. Categories screen: add, rename (EN/HI), order, delete (videos keep no category).
4. **Publications**: upload PDF + cover; **book-style reader** with page-turn, **fullscreen**, zoom, page jump and an optional download button.
5. **Contact**: form with Turnstile; messages saved to D1 and shown in admin, with optional email notification.

### Phase 5: Polish & checks
- SEO: titles, descriptions, Open Graph images, `sitemap.xml`, `hreflang` tags for EN/HI.
- Accessibility review (contrast, keyboard navigation, screen readers).
- Performance check (image sizes, Lighthouse score).
- Mobile testing on all pages.
- Code review and pre-deploy check.

### Phase 6: Go live (last step, as you asked)
1. Add the domain to Cloudflare. It will copy your existing DNS records. **Check MX/email records** if you use email on this domain.
2. At **GoDaddy**, change the nameservers to the two Cloudflare gives you (takes minutes to a few hours).
3. Attach the domain to the Worker as a **Custom Domain** (`example.org` and `www`).
4. Move the Cloudflare Access login to `yourdomain/admin`.
5. Final checks: HTTPS, redirects from `www` and the workers.dev address, sitemap submitted to Google Search Console.

---

## Still needed from you
1. **Full organization name**: what AISGEF stands for. This goes in the header, page titles and SEO.
2. **Hindi translations**: will admins type Hindi themselves, or do you want a **"Translate to Hindi" button** in admin that fills in a draft with Cloudflare Workers AI, for an admin to review?
3. **GitHub account**: for the code repository and auto-deploys.
4. **Design inputs** (Phase 1): logo, colors, reference sites.
