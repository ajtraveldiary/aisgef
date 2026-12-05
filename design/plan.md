# AISGEF website: design and UI-flow improvement plan

**Date:** 5 December 2026
**Scope:** the public site, in English and Hindi. The admin panel is not covered here.
**How it was reviewed:** every public page type on the live site (aisgef.org / aisgef.workdesk.workers.dev) and on the local dev server, at 1440 px (desktop) and 375 px (phone), plus the homepage in Hindi. The source was read for the header, hero, homepage, footer, title band and section heads.
**Method:** the *design-critique* framework (first impression, usability, hierarchy, consistency, accessibility) and the *tasteskill* frontend rules. Those rules were adapted for this site: an organisation's site is led by photographs, type and flat colour, not by visual effects. Each page gets one memorable moment, a single entrance on load and a consistent hover response, and nothing fades in as you scroll.

This plan sits beside [`../PLAN.md`](../PLAN.md), the build-and-deploy roadmap. That roadmap is mostly done; this plan covers what comes after it.

---

## 1. Overall impression

The site has a real identity: placard type, federation red, rally photographs and a hero that reads like a protest poster. That is rare for a union site, so keep it. The biggest opportunity is that **the homepage and the inner pages feel like two different websites**, and **the federation itself is never introduced**. A first-time visitor sees a dramatic campaign poster, then a list of news and a footer. They never learn what AISGEF is, how many states and organisations it brings together, or how to join. Inner pages are calm and correct but sparse: a big white title, a lot of empty space, then thin content.

## 2. What works (keep it)

- **Placard typography** (Anek, condensed, weight 800) in both scripts, with careful Devanagari line-heights.
- **The hero's core idea**: the campaign is the headline and the next action, with its date and a countdown, sits beside it.
- **Real photographs** of conventions and rallies in the news. These are the strongest visual asset.
- **The footer**: the federation's name set across the width like a banner is memorable.
- **Bilingual handling**: Hindi pages are complete, untranslated text is marked with `lang`, and the language switch keeps you on the same page.
- **The technical floor**: axe-clean, fast fonts, keyboard-accessible menus, a book reader with full screen.

---

## 3. Findings

Severity: 🔴 high impact · 🟡 moderate · 🟢 minor polish.

### 3.1 First impression (the first screen of the homepage)

| Finding | Severity | Recommendation |
|---|---|---|
| The federation is never introduced. The header shows "AISGEF"; the full name appears only in the footer; there is no line that says what AISGEF is or how big it is. | 🔴 | Add an identity line to the hero ("All India State Government Employees' Federation: *N* organisations in *M* states") and use the real logo in the header. |
| The headline rotates through the five demands every few seconds. A visitor can be mid-sentence when it changes. The text below it stays on pensions while the headline says "Regularise contract workers", so the two disagree. Screen readers announce every slide joined into one long heading. | 🔴 | Make the `h1` the campaign headline and keep it still. Show the charter of demands as a static numbered list in the next section (as in mockup A). If you keep the rotation, move it out of the `h1` into a decorative band. |
| Phone: the gold "Join the rally" button is below the first screen at 375 px. The first screen shows a headline and a small text link only. | 🔴 | Put the main button inside the first screen on phones, shrinking the placard if needed. |
| The hero mixes three visual languages: placard type, a monospace all-caps label ("CHARTER OF DEMANDS • 01 / 05"), and a frosted-glass card on a gradient. The glass and the mono label read as a tech-startup style rather than a rally poster. *(You asked for this restyle on 5 Dec; this is a suggestion to revisit it, not a mistake to fix.)* | 🟡 | Go back to flat surfaces: an oxblood event card with a marigold top bar and no blur, and the label in Anek (not mono, not all caps). Keep the photograph, with a flat red-to-dark duotone or a solid shade instead of a multi-stop gradient. |

### 3.2 Usability and flow

| Finding | Severity | Recommendation |
|---|---|---|
| The desktop menu has 10 items plus the language switch: Home, AISGEF▾, Organisations▾, TUI, News, Events, Gallery, Videos, Publications, Contact. "Home" repeats the logo and "TUI" is jargon. | 🔴 | Cut to six: **About▾** (About, History, National Executive, National Conference, Trade Union International) · **States▾** · **News & Events▾** · **Publications** · **Media▾** (Gallery, Videos) · **Contact**. |
| There is no path to get involved. An employee who wants to join or reach their state union has to discover the Organisations menu. | 🔴 | Add a **"Find your state organisation"** flow: a homepage states section, a state picker on Contact, and a clear "Contact your state organisation" call on org pages. |
| There is no sharing. Unions spread news on WhatsApp, but news, events and publications have no share or copy-link action. | 🔴 | Add **Share on WhatsApp**, **Copy link** and the native share sheet on phones to news articles, events and publication pages. |
| Events have no page of their own. The hero links to `/events#event-1`, and the events list is one sparse row. | 🟡 | Add event detail pages: date, time, venue with a map link, organiser, an **Add to calendar** (.ics) file and a share button. Show past events as a lighter archive with links to their news and photos. |
| Empty sections are public: "National Executive will be published soon" and "Contact details will be published here soon". On a live site these look unfinished and cost trust. | 🔴 | Fill them before promoting the site, or hide the menu item and page until there is content (an admin "published" switch per page). |
| On the homepage gallery, tiles that look the same behave differently: an album opens its page, a news photo opens full-screen. Three tiles in a four-column grid leave an empty slot. | 🟡 | One behaviour for all tiles: open the album or the article. Use a grid that fits the count (3 → three columns) or always fetch 4. |
| Videos: the homepage crops every video to a tall card; `/videos` shows 16:9 cards. Shorts and long talks are mixed together. | 🟡 | Split them: "Talks and speeches" (16:9, the larger player) and "Shorts" (a tall row). Use the same card on the homepage and on `/videos`. |
| Side menus disagree. On About the menu is titled "AISGEF" (About, History, National Executive, National Conference). On TUI it is "Federation" (About the federation, Our history, Contact us, National Conference, TUI), so the same pages appear under different names and in different sets. | 🟡 | One side menu for the whole About section, with the same labels as the header. |
| News addresses are cut mid-word (`…-faridabad` becomes `…-farid`; `…-d`). | 🟢 | Cut slugs at a word boundary, about 60 characters. Existing ones can stay, or redirect. |
| There is no search, and content in three languages is growing (news, magazines). | 🟡 | Phase 6: site search over news, publications, events and pages (D1 FTS5), with a search icon in the header. |
| News article: "← All news" sits only at the bottom, and nothing comes next after you finish reading. | 🟢 | Add "Next story", related news from the same state or organisation, and the share bar. |

### 3.3 Visual hierarchy

- **What draws the eye first:** the placard headline. That's correct, but it moves (see 3.1).
- **Homepage reading flow:** hero → charter band → news and publications → videos → gallery → footer. Every section after the hero sits on white with hairline dividers, so the page goes flat after the first screen. There's no second high point and nothing about the states, which is the federation's whole reason to exist.
- **Inner pages:** a tall white title band (red bar, huge title, small intro), then content that often fills less than half a screen (Events, National Executive, Contact, Affiliates). The large empty band pushes the little content there is down, and the step from the dark, dramatic homepage to the plain white pages feels abrupt.
- **Emphasis:** the lead news story on `/news` is presented well (large photo with headline). The homepage's news uses small thumbnails, so the best photographs are wasted.

### 3.4 Consistency

| Element | Issue | Recommendation |
|---|---|---|
| Buttons | Four styles: gold solid (hero), red solid ("Read", "All affiliate organisations"), text link with an arrow ("Read the details →"), and red text with no arrow ("All news"). | One **primary** (red solid; marigold only on red or dark grounds), one **secondary** (outline), one **text link** style. |
| Dates | "3 Dec 2026" on the homepage, "3 December 2026" on news pages. | One format per language: "3 December 2026" / "3 दिसंबर 2026". |
| Section heads | News and Publications have a thick black rule under the head; Videos and Gallery do not. | The same `SectionHead` everywhere, rule included. |
| Cards | The gallery caption is a white badge over the photo on the homepage and text under the photo on `/gallery`. Video cards differ between the homepage and `/videos`. | One card per content type, used everywhere. |
| Labels | "Organisations" in the menu, "Affiliate Organisations" on the page, "State organisations" on Contact. | Pick one public name; "State organisations" is clearest for members. |
| Uppercase and mono | The design directions say "no all-caps eyebrow labels", but the hero and "LATEST ISSUE" use them. | Follow the directions: sentence case in Anek. |

### 3.5 Accessibility

- **Contrast:** body and meta text pass. Footer headings at 70% white on red come to about 4.6:1, which passes AA only just, so don't lower them further.
- **Touch targets:** fine; the footer links were enlarged in Phase 5.
- **Motion:** the rotating headline has a pause button (good), but a moving `h1` is still hard for low-vision and cognitive users (see 3.1).
- **Readability:** body text at 17 px with a 1.55 line-height is good. The intro text in title bands can rise from 1.2 rem to the body's measure, but should stay at 65–70 characters a line.

---

## 4. Design direction (the rules for every change below)

1. **Back to the Placard, kept consistent.** Flat red, oxblood, white and black, with marigold only for the next action and focus rings. No glass, blur or multi-stop gradients; one duotone treatment for photographs placed under type.
2. **Photographs lead.** Every screen of the homepage carries a real photograph or a cover. Thumbnails become large where the photograph is good. Captions do not explain photographs (credits, if any, go in one footer line).
3. **One system.** One title band (in two sizes), one section head, one card per content type, three button styles, one date format, one side menu per section.
4. **Rhythm:** white sections with **one oxblood band** mid-page (the charter or the publications shelf) and **one full-bleed photograph band**. No more all-white runs with hairlines.
5. **Motion stays restrained:** the hero enters once on load; hover gives a 2 px lift on cards, a 1.03 zoom on photographs and underlines that draw in; buttons respond on hover and press. **One** memorable moment per long page: the charter's words lighting up one by one as you read (word-highlight), or the History page told in full-width photograph chapters. Nothing fades in on scroll; no parallax, carousels or auto-rotating text.
6. **Every screen has a job and one main action.** No section shows only a "coming soon" message.

---

## 5. Phased plan

Each phase can ship on its own. Phases 1–2 are small and low-risk; phase 3 is the biggest visible change.

### Phase 1: Quick fixes (about 1–2 days)
Goal: remove the rough edges a visitor notices today, without changing the look.

1. Hero: make the `h1` static (the campaign headline); keep the rotating demand outside the heading. Fix the body text so it matches the headline. → `src/components/HomeHero.astro`
2. Hero on phones: bring the main button inside the first screen at 375 and 320 px. → `HomeHero.astro`
3. One date format across the site. → `src/i18n.ts` (`formatDate`), `HomePage.astro`
4. Unify the About side menu (the same labels and set on About, History, National Executive, National Conference and TUI). → `src/components/SectionNav.astro`, `StaticPage.astro`, the TUI page
5. Homepage gallery: one tile behaviour (link) and a grid that fits the count. → `HomePage.astro`
6. Section heads: the same rule under every head. → `SectionHead.astro`
7. News slugs cut at a word boundary for new stories. → `src/lib/admin-news.ts`
8. Hide empty public pages (National Executive, Contact details) until filled, or fill them. → content, or a "show in menu" switch

**Done when:** no rotating heading; the main button is visible on the first screen at 320, 375 and 1440 px; dates match everywhere; no empty "coming soon" page is linked from the menu.

### Phase 2: Design system tightening (about 2–3 days)
Goal: one system, so every later page looks related.

1. **Buttons:** `.btn-primary`, `.btn-secondary` and `.link-more` in `global.css` (with hover step and press), replacing the four ad-hoc styles.
2. **Cards:** `NewsCard`, `EventCard`, `VideoCard` (wide and tall variants) and `AlbumCard`, one of each used everywhere; hover is a 2 px lift and photograph zoom.
3. **Title band:** a `compact` size for list pages (News, Events, Videos, Gallery, Publications), roughly half the current height, and a **photo** variant (duotone photograph behind the title) for About, History, a state page and an organisation page.
4. **Hero restyle (if you agree, see section 6):** a flat oxblood event card with no blur, the label in Anek sentence case, and the photograph under a single flat shade.
5. **Spacing tokens:** one section padding scale (desktop and phone) in `@theme`, used by every section.
6. Write the system down in `design/system.md`: tokens, buttons, cards, bands, motion rules and the Hindi type rules.

**Done when:** a grep finds no one-off button or card classes in public components, and the home, news, events and publications pages share the same card and button set.

### Phase 3: Homepage restructure (about 3–4 days)
Goal: introduce the federation, give the page a second high point, and lead people to their state.

The new order, one idea per screen:

| # | Section | Content | Ground |
|---|---|---|---|
| 1 | **Hero** | Static campaign placard, an identity line ("All India State Government Employees' Federation: N organisations in M states"), primary button to the next event, secondary "Read the charter"; the event card with countdown. | Photograph + flat shade |
| 2 | **Charter of demands** | Five numbered demands, large, in the page's language. **The page's one moment:** the words light up as the section is read (word-highlight). A link to the OPS explainer page. | **Oxblood band** |
| 3 | **News and events** | Lead story with a large photograph, three more rows; beside it the next three events as date tiles. | White |
| 4 | **The states** | A roll call of the 36 states and union territories (from mockup B). States with affiliates are in red and link to their pages; others are grey. Title: "Find your state organisation". | White |
| 5 | **From the movement** | A full-width photograph band: the latest album's best photograph, linking to the gallery. | Full-bleed photograph |
| 6 | **Read and watch** | The publications shelf (magazines first, the latest issue large) and a row of talks; Shorts as a small tall strip. | Light surface |
| 7 | **Close** | "Stand with your union": two actions, *Find your state organisation* and *Contact the federation*, then the footer. | Red (the footer) |

Files: `src/components/HomePage.astro`, `HomeHero.astro`, new `StatesRollCall.astro` (reuses `src/data/states.ts` and `listPublishedOrgs`), new `CharterSection.astro`, `src/i18n.ts` labels, and an admin field for the identity line's numbers (or count them from published organisations).

**Done when:** the first screen says who AISGEF is; at 1440 × 900 every section fills one screen on its own; the states section links to every published affiliate; Hindi matches English.

### Phase 4: Inner pages (about 4–6 days, can be done page by page)

- **About and History:** the photo title band; History as **photograph chapters** (one full-width photograph per period with a short text panel; this page's moment). Pull quotes in placard type.
- **National Executive:** group the cards by office (President, General Secretary, Secretaries, Members), with the president and general secretary larger.
- **States / Affiliates:** `/affiliates` becomes the roll-call grid from Phase 3 at full size. An organisation page gets a header with logo, full name, state and founding year, and a large group or rally photograph when there is one. Office bearers come before the long about text, which gets a "read more" fold.
- **News:** the list keeps its lead story; add filters by state and organisation (`?state=`), a share bar, next story and related stories on articles.
- **Events:** event detail pages (`/events/[slug]`) with map link, Add to calendar (.ics), share, and the organiser linked. The list becomes Upcoming (large date tiles) and Past (compact, linked to news and photos).
- **Publications and magazines:** show the shelf with a cover-forward layout; filter by language (Hindi, English, Malayalam…) as well as by state; "Read" is the primary button and "Download" secondary. The magazine page shows the latest issue large beside the description, then earlier issues on a year shelf.
- **Gallery:** an album page gets a large first photograph and a masonry grid; the album list shows the photo count and date on the card.
- **Videos:** two shelves, Talks (16:9) and Shorts (9:16), each with category chips.
- **Contact:** lead with "Contact your state organisation" (state picker), then the central office. Hide the central office block until the details exist.

**Done when:** no inner page shows less than about half a screen of content under its title band, and each page type uses only Phase 2 components.

### Phase 5: Phone flow (about 2 days)

1. Phone menu: group the sections as expandable headings (About, States, News & Events, Media), so the menu fits one screen; the language switch and Contact are always visible.
2. Sharing: the native share sheet (`navigator.share`) with WhatsApp as the fallback on news, events and publications.
3. Publications on phones: a sideways shelf of covers instead of a tall two-column stack.
4. Homepage on phones: the charter stays visible, and the states roll call becomes a searchable list with a state picker.
5. Check every page at 320, 375, 768 and 1024 px: no sideways scrolling, tap targets of 44 px or more, and the hero's button on the first screen.

### Phase 6: Findability (about 2–3 days)

1. Site search: D1 FTS5 over news, events, publications, magazine issues and pages in both languages; `/search?q=`; a search icon in the header that opens a full-width field.
2. Consistent breadcrumbs on every page below the top level.
3. "Related" blocks driven by state or organisation on news, events and publications.

### Phase 7: Content and trust (ongoing; needed before promoting the site)

1. The central office's contact details, and the National Executive with photographs.
2. The real logo in the header, and an Open Graph share image per section (a photograph plus the placard title), so links shared on WhatsApp look right.
3. One strong rally photograph per campaign and per state page; ask affiliates for group photographs.
4. An explainer page on the old pension scheme (OPS), linked from the charter.
5. Hindi for every page title and intro, and a translation pass on news headlines.

### Phase 8: Verification (after each phase)

- Screenshots at 1440, 1024, 768, 375 and 320 px in English and Hindi, compared with the previous version.
- axe (WCAG 2.1 AA) on every public page type; keyboard pass on the menu, share, search and the book reader.
- Lighthouse on phone settings: keep performance above 85 and accessibility at 100.
- Reduced motion: nothing moves and nothing stays hidden.
- Page weight: the homepage stays under 800 KB with photographs (responsive `srcset` through Cloudflare Image Transformations).

---

## 6. Decisions needed from you

1. **Hero style:** keep the glass card, gradient and mono label from your 5 December restyle, or return to the flat Placard surfaces (recommended)?
2. **Rotating demands:** keep the rotation (outside the heading), or a static headline with the charter as its own section (recommended)?
3. **Menu names:** are "About", "States", "News & Events", "Media" acceptable, and is "State organisations" the right public name for affiliates?
4. **Identity numbers:** may the hero show counts (organisations, states, members)? Members only if you have a figure you can stand behind.
5. **Order of work:** the suggested order is 1 → 2 → 3, then 4–6 as content arrives. Phase 7 (content) runs alongside and is mostly yours to supply.
