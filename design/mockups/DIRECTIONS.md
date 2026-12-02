# AISGEF homepage: three design directions

**Subject:** All India State Government Employees' Federation, a left trade-union federation that brings together the state government employees' organizations of every state in India.
**Audience:** members (state government employees in affiliated organizations) and the general public.
**Primary job of the homepage:** show what the federation is fighting for right now, and get members to the latest news, circulars and publications in English or Hindi.
**Chosen: A. Placard** (2026-12-02).
**Fixed brand:** logo red `#9F121B`, white, heavy grotesque wordmark.

All copy in the mockups is **sample text** written for layout only (demands, news, dates). It must be replaced or confirmed before launch.

---

## A. Placard
Rooted in the rally placard and the hand-held banner: the federation speaks in demands.

- **Color:** Federation Red `#9F121B` · Oxblood `#5E0A10` · White `#FFFFFF` · Marigold `#F4B41A`, used only for the date of the next action · Black `#000000`
- **Type:** *Anek Latin + Anek Devanagari* (Ek Type, Mumbai). One family that covers both scripts with a width axis: condensed, 800 weight for placard headlines; normal width, 400 weight for reading.
- **Layout:** a full-bleed red hero where the current campaign is the headline, set left-aligned in English with the Hindi at **equal size and weight** underneath, as a bilingual placard would be. Below it, the charter of demands is a genuinely numbered list on oxblood. News, publications, videos and gallery follow on white.
```
[AISGEF]  About  History  News  Gallery  Videos  Publications  Contact   हिंदी
█████████████████████████████████████████████████████████████
█ RESTORE THE OLD                                  Next action   █
█ PENSION SCHEME                                   16 Dec 2026   █
█ पुरानी पेंशन योजना बहाल करो                       (marigold)    █
█████████████████████████████████████████████████████████████
▓ Charter of demands  1 …  2 …  3 …  4 …  5 …  (oxblood)        ▓
News list (date | headline)              Publications shelf
Videos: 1 large + 2 small                Gallery strip
```
- **Memorable thing:** the placard headline. Everything else is quiet.

## B. Roll call
Rooted in what a federation *is*: organizations from every state, standing together.

- **Color:** White `#FFFFFF` · Federation Red `#9F121B` · Black `#000000` · Slate `#5B6470` (state names at rest) · Mist `#E6E8EB` (rules and placeholders)
- **Type:** *Eczar* (Rosetta), a sharp, high-contrast display serif drawn for Devanagari and Latin, for headings. *Hind* for body and UI.
- **Layout:** the hero is a typographic roll call of all 36 states and union territories, each name in English with Hindi beneath, in a tight aligned grid like a roster or attendance register. Hovering or focusing a state lights it in red; that's the only motion, and it answers the user. A statement and the logo sit above the roster. News items carry the state they come from.
```
[AISGEF]                     nav                              हिंदी
State government employees of India,
organised as one federation.
┌──────────┬──────────┬──────────┬──────────┬──────────┬──────────┐
│Andhra P. │Arunachal │Assam     │Bihar     │Chhattisg.│Goa       │
│आंध्र प्रदेश│अरुणाचल  │असम       │बिहार      │छत्तीसगढ़  │गोवा      │
│ … 36 states and UTs, red on hover …                              │
└──────────┴──────────┴──────────┴──────────┴──────────┴──────────┘
News from the states (state tag + headline, 3 columns)
Publications shelf · Videos · Gallery
```
- **Revision:** I first sketched a map of India. Dropped it: map boundaries in India are legally sensitive, and a roster says "federation" more precisely than geography does.

## C. Notice board
Rooted in how members actually use the union: circulars, notices, memoranda.

- **Color:** White `#FFFFFF` · Federation Red `#9F121B` · Graphite `#262626` · Ledger Grey `#F1F1EF` (panel) · Stamp Blue `#1F3A8A` (only for document dates, like an office date stamp)
- **Type:** *Mukta* (Ek Type), a clean humanist sans with matched Devanagari, used from 300 to 800. The full name is set in both scripts at the same large size.
- **Layout:** a two-column hero. Left: the full name, English and Hindi, as an institutional lockup under a red rule. Right: a notice board listing the latest four circulars as documents (number, date stamp, title, PDF link). Then a publications shelf, an asymmetric gallery mosaic and videos.
```
[AISGEF red tile]   nav                                       हिंदी
━━━━━━━━━━━━━━━━━━━━━━━━━
All India State Government        │ Notice board
Employees' Federation             │ Circular 14/2026   02.12.2026
अखिल भारतीय राज्य सरकारी           │ National executive decisions  PDF
कर्मचारी महासंघ                     │ Circular 13/2026   …
Short statement of purpose        │ All circulars
Publications shelf (covers)
Gallery mosaic                    Videos
```
- **Memorable thing:** the bilingual name lockup and stamp-dated notices.

---

### Shared quality floor
Responsive to 360px, visible keyboard focus, `prefers-reduced-motion` respected, AA contrast, `lang="hi"` on every Hindi run.

### Generic defaults deliberately avoided
No cream backgrounds, no all-caps eyebrow labels, no middle-dot meta strings, no arrows appended to links, no identical shadowed rounded cards, no stats band.
