# AISGEF Website: Build & Deploy Plan

## What we're building
A bilingual (English main, Hindi second) organization website, hosted on **Cloudflare Workers**, with a Google-login admin panel for managing all content.

**Public pages:** Home, About, History, National Executive, Affiliate Organisations (by state, one page per organisation), Contact (plus any other static pages), News, Image Gallery, Video Gallery, Publications.

**Site map (menu):**
```
Home
AISGEF
├── About
├── History
└── National Executive
Affiliate Organisations
├── Kerala
│   └── FSETO
└── Tamil Nadu
    ├── TNA
    └── TNG
    (… every state/UT that has an affiliate)
News · Gallery · Videos · Publications · Contact
```
On a computer, "Affiliate Organisations" is a 3-level dropdown (states, then each state's organisations). On phones it is a link to the Affiliate Organisations page instead of a deep menu.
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
- `organisations`: slug, short name (e.g. FSETO), full name EN/HI, state, logo, write-up EN/HI, address, website, social links, sort order, published
- `office_bearers`: organisation (empty = AISGEF National Executive), name EN/HI, post EN/HI, state, photo, sort order
- `publications` and `news` get an optional organisation (empty = the federation's own)
- `magazines`: slug, title EN/HI, description EN/HI, usual language, state, organisation, download default, published; each **issue** is a row in `publications` with `magazine_id`, `issue_month` (YYYY-MM) and `issue_key` (its address)
- `contact_details`: one row with the central office's address EN/HI, phones, WhatsApp, emails, office hours EN/HI, Google Maps link and social links (no contact form: the user decided 2026-12-03)

Large uploads (PDFs and photos) go **directly from the browser to R2** through signed upload URLs, so file size isn't limited by the Worker.

---

## URL structure
```
/                 English home          /hi/                 Hindi home
/about            /history              /hi/about ...
/national-executive
/affiliates                    all states with their organisations (the phone menu goes here)
/affiliates/kerala             one state's organisations
/affiliates/kerala/fseto       one organisation: profile, office bearers, publications, news
/news             /news/[slug]
/gallery          /gallery/[album]
/videos
/publications     /publications/[slug]  ← book reader + fullscreen
/magazines/sangharsh-patrika           one magazine: latest issue, earlier issues by year
/magazines/sangharsh-patrika/2026-12   one issue (book reader); a second issue that month is 2026-12-2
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
3. ✅ **Video gallery** (live 2026-12-03, `migrations/0006_videos.sql`): `/videos` (24 per page) with category filter chips (`?category=slug`), Hindi under `/hi/videos`, homepage shows the latest 3. Each video shows only its thumbnail until a visitor presses play, then the youtube-nocookie player loads in place (one video plays at a time; without JavaScript the link opens YouTube). Written in-house instead of the lite-youtube-embed package. Admin: paste any YouTube link (watch, youtu.be, Shorts, live, embed); the server checks it with YouTube's oEmbed service, fills in the title, refuses private, missing, embedding-disabled or duplicate videos, and records whether a 1280 px thumbnail exists. EN/HI title and description, date, category, draft/publish, remove with a confirm page. Categories screen: add, rename (EN/HI), order, delete (videos keep no category).
4. ✅ **Publications** (live 2026-12-03, `migrations/0007_publications.sql`): `/publications` (24 per page) and `/publications/[slug]`, Hindi under `/hi/publications`, homepage shows the latest 3. "Read" opens a full-screen **book reader** (PDF.js + page-flip, both loaded only when opened): two-page spreads on wide screens and one page on phones, page-turn by dragging, swiping, buttons or arrow keys, page jump, zoom (150/200/300 %, drag to pan), browser **full screen**, optional download button, and the phone Back button closes it (`#read` also opens it directly). Only visible and nearby pages are drawn, and the PDF is fetched in byte ranges (`/media/…` now answers `Range` requests), so long PDFs open quickly. Admin: create the details (EN/HI title and description, date, document language, download on/off, draft/publish), then upload the PDF (up to 95 MB, streamed straight into R2 with upload progress; checked as a real PDF; pages counted in the browser). The cover is made automatically from page 1; admins can upload their own cover or go back to page 1. Replacing or deleting removes the old files from R2. PDF.js run-time files (Hindi character maps, standard fonts, image decoders) are copied into `public/pdfjs` by `scripts/copy-pdfjs-assets.mjs` before `dev` and `build`, so nothing loads from a third-party CDN. Known limit: pages are drawn as images, so screen-reader users need the download button or the PDF link (review in Phase 5).
   - **Published by state** (`migrations/0008_publication_state.sql`): every publication belongs to the federation (all-India, the default) or one of the 28 states and 8 union territories (list in `src/data/states.ts`; codes are fixed, names can be corrected). `/publications` has a "Published by" filter (`?state=kerala`) showing only states that have publications, with counts; covers and the detail page show the state, the breadcrumb links to that state's list, and "More from Kerala" shows the same state's other publications (falling back to the latest from everyone). Admin: a State field on the form, plus a state filter and a "Published by" column in the list. For now only central admins upload.
5. ✅ **New menu and AISGEF section** (built 2026-12-03, `migrations/0009_office_bearers.sql`; live): header menu is now Home · AISGEF ▾ (About, History, National Executive) · News · Gallery · Videos · Publications · Contact. On wide screens the AISGEF item opens a dropdown on hover, click or keyboard (Escape closes it and returns focus); on phones the slide-out menu lists the three pages under an "AISGEF" heading. About, History and National Executive share an AISGEF side menu, and the footer links to National Executive. **National Executive** (`/national-executive`, `/hi/national-executive`): photo cards (4:5, face near the top; red card with initials when there's no photo) with name, post and state, in Hindi where given; a "will be published soon" note while the list is empty. Admin → National Executive: add, edit, hide or remove members (name and post in EN/HI with suggested posts, state, photo resized in the browser to 1000 px), and change the order with top/up/down/bottom arrows. Stored in `office_bearers` with `org_id` empty, ready for each affiliate's office bearers in 4.6. "Affiliate Organisations" joins the menu in 4.6.
6. ✅ **Affiliate organisations** (built 2026-12-03, `migrations/0010_organisations.sql`; live): `/affiliates` lists every state with its organisations (jump links when there are more than four states), `/affiliates/kerala` one state's, `/affiliates/kerala/fseto` one organisation: short name as the title, full name, about text, **office bearers** (same cards as the National Executive), its **publications** and **news**, and a side column with logo, address, phones, email, website and social links, year founded and the other affiliates in the state. Hindi under `/hi/affiliates`; the about text and full name fall back to English. Menu: "Affiliate Organisations" opens a panel on wide screens with states on the left and the hovered or focused state's organisations on the right (keyboard: Tab goes state → its organisations → next state); on phones it's a plain link to `/affiliates`. Only published organisations appear, and the menu item is a plain link until there is one. The homepage "Find your state organisation" button now goes to `/affiliates`. Admin → Affiliates: list grouped by state with counts, add/edit (short name, state, EN/HI full name and about text, contact details, links, logo resized in the browser, draft/publish), office bearers per organisation with the same reorder arrows as the National Executive, and delete (removes its logo and office bearers; its publications and news stay, as the federation's). Publications and news have an optional **Organisation** field; a publication takes its organisation's state, and both show the organisation's name with a link to its page.
7. ✅ **Magazines** (built 2026-12-03, `migrations/0011_magazines.sql`; live): a magazine is one unit with monthly issues. `/publications` shows **Magazines** first (each card shows its latest issue's cover, "Latest: December 2026 · 3 issues", stacked-sheet look), then **Other publications** (one-offs); the state filter covers both, and a magazine counts once. `/magazines/<slug>`: name, description, publisher, the latest issue large with a Read button, then earlier issues grouped by year. `/magazines/<slug>/<YYYY-MM>`: the issue in the same book reader, titled "Sangharsh Patrika, December 2026" (plus its own title for a special issue), breadcrumb to the magazine, "More issues". Hindi under `/hi/magazines`. A magazine appears only when it is published and has at least one published issue with a PDF; unpublishing the magazine hides all its issues. Issues also appear on the homepage's latest publications and on their organisation's page. Old `/publications/<issue>` addresses redirect. Admin → Publications: a Magazines section (issue count, latest month, drafts, missing PDFs, "Add an issue") above the one-off list; magazine screen with its issues by year, settings (EN/HI name and description, publisher state or organisation, usual language, download default, publish) and delete (removes every issue and file); issue screen: month + year, optional EN/HI title and description, language, download, publish, then the same PDF and cover upload as other publications. A second issue in the same month is allowed and flagged.
8. ✅ **YouTube channel → videos** (built 2026-12-03, `migrations/0012_youtube_channels.sql`; live): Admin → Videos → YouTube channel: paste the channel's link (`@name`, `/channel/UC…`, or a link to one of its videos) to connect it, with an optional category for its videos. Connecting adds its latest 15 videos (the limit of YouTube's free public feed, no API key); after that a Cloudflare schedule (`*/15 * * * *`, `src/worker.ts` → `syncAllChannels()` in `src/lib/youtube-channels.ts`) adds every new upload, Shorts and live streams included, published at once (a video that can't be embedded is added as a draft). Titles in Devanagari also fill the Hindi title; the description keeps its first paragraph. Until an admin edits an imported video, title changes on YouTube are followed. Removing a video from the website records it in `video_skips`, so the check never adds it back (adding it by hand clears that). "Check now" button, last-check time and any error shown per channel; disconnecting keeps or removes its videos. Hand-added videos work as before.
9. ✅ **Contact details** (built 2026-12-03, `migrations/0013_contact_details.sql`; live). There is no contact form: the user decided that. `/contact` and `/hi/contact` show the central office's address with an "Open in Google Maps" link, tap-to-call phones, a WhatsApp chat link, email links, office hours and social links. Beside them is "State organisations": every state with its affiliates, linking to their pages, and a button to `/affiliates`. The title and introduction still come from Admin → Pages → Contact, and any extra text there is shown below the details. The footer does not show contact details (user's decision). Admin → **Contact details** (it replaces the "Messages (soon)" menu item) edits them, with the Hindi address and hours falling back to English. Until something is filled in, the page says the details will be published soon.

10. ✅ **National Conference page** (2026-12-03, `migrations/0014_national_conference.sql`): AISGEF menu is now About · History · National Executive · National Conference (also in the footer). `/national-conference` is an ordinary page edited in Admin → Pages, with placeholder text until replaced, and shares the AISGEF side menu.

### Later (to plan)
- **State admins**: let each state organisation upload and edit only its own publications, news, profile and office bearers. Needs a list of admins with their state in D1, Cloudflare Access emails mapped to a state, and every admin screen limited to that state; central admins keep full rights.

### Phase 5: Polish & checks (done 2026-12-04)
- ✅ **SEO**: `/sitemap.xml` lists every public page in English and Hindi with `hreflang` alternates (en, hi, x-default) and last-changed dates; drafts and hidden items are left out. `/robots.txt` keeps `/admin` and `/api/` out of search engines and points to the sitemap. Every page has a canonical link and `hreflang` links; 404 pages say `noindex` instead. Open Graph and Twitter card tags on every page; the homepage carries the federation's Organization details (JSON-LD).
- ✅ **Accessibility**: axe (WCAG 2.1 AA and best practice) finds nothing on all 51 public pages at desktop and phone widths, nor on 19 admin screens. Fixed: contact details list structure, contrast of the large "404", a name for the photo viewer. Keyboard checks pass for the skip link, AISGEF dropdown, affiliates panel, phone menu, photo viewer, book reader and video player (Escape returns focus). Known limit: the book reader draws pages as images, so screen-reader users use the download button or the PDF link.
- ✅ **Speed**: the Anek fonts are self-hosted from `src/assets/fonts`, trimmed to the weights (400–800) and widths (75–100 %) the site uses: Hindi font 709 → 444 KB, English 102 → 72 KB, and Hindi pages no longer download a second Latin font. The English font is preloaded. Pages went from about 1 MB to 540–700 KB. The main image on gallery, publication and magazine pages loads first (`fetchpriority`). New PDF covers are made 800 px wide (were 1000 px), about half the bytes. Lighthouse on the live site (phone settings): accessibility, best practices and SEO 100; performance 81–100, varying between runs. The Hindi font (444 KB, cached for a year after the first visit) is the largest download; every page uses it for its Hindi subtitle.
- ✅ **Phones**: every public page checked at 320 and 375 px: nothing scrolls sideways (the header's language button no longer sticks out at 320 px), and the footer links have bigger tap areas.
- ✅ **Code review**: admin sign-in can't be bypassed with path tricks (`/%61dmin`, `//admin` etc.); cross-site form posts to the admin are refused (Astro's origin check); editor HTML is cleaned against an allowlist; uploads are limited to fixed image types and PDFs. Every response now carries `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy` and `Permissions-Policy` headers. `npm audit` reports only the `ws` library inside Wrangler's local development server, which the live site doesn't use.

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
