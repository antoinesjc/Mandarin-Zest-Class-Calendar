# Mandarin Zest Class Calendar

The public session calendar shown on mandarinzest.com/mandarin-zest-club.

Sessions are no longer typed into the HTML. Hosts add them to the club's
Google Calendar, and a GitHub Action rebuilds `events.json` from it every
6 hours. **Only the session title, date, time, level and category are
published. Google Meet links, descriptions, locations and attendees never
leave Google Calendar.**

## One-time setup

1. **Copy the calendar's secret address.** In Google Calendar (on a computer),
   open Settings → click the club calendar on the left → *Integrate calendar*
   → copy **Secret address in iCal format**. Treat it like a password.
2. **Store it as a secret in this repo.** On GitHub: Settings → Secrets and
   variables → Actions → *New repository secret*.
   Name: `CALENDAR_ICS_URL`. Value: the address you copied.
3. **Run it once.** Actions tab → *Sync class calendar* → *Run workflow*.
   After that it runs by itself every 6 hours.

If the secret address ever leaks, reset it in the same Google Calendar
settings screen and paste the new one into the GitHub secret.

## For hosts: how to name sessions

Give the session a short name (a leading "MZ Club" is removed automatically), then set its
**level**, **category** and **host** with one line each in the Google Calendar event description:

```
Level: Beginner
Category: Conversation, Culture
Host: Dorota
```

- **Level**: `Beginner`, `Intermediate`, `Advanced` or `All levels` (one per session).
  Visitors who filter on a level also see the "All levels" sessions.
- **Category**: one or more of `Conversation`, `Culture`, `Grammar`, `Characters`, `Book club`,
  `Listening`, `Reading`, `Vocabulary`, `No agenda`, separated by commas. The first one sets the colour.
- **Host**: shown on the session on the website ("with Dorota") and in its details.
- Labels and colours: `categories.js` (shared by the calendar, the trial widget and the next-session strip).
- No `Level:` line? It is guessed from the title ("Advanced…", or an HSK range like `(HSK 3-4)`), else no level is shown.
  "All levels" means anyone can join, so it only appears when a host writes `Level: All levels`.
  No `Category:` line? It is guessed from title words (vocab, reading, listening, character, grammar, book club,
  food/holiday/geography → Culture, TopicTBD → No agenda), else Conversation.
- Visitors filter by level and category above the calendar. A page can open it pre-filtered:
  `…Calendar.html?level=beginner&category=conversation,culture` (`?level=all-levels` = only sessions open to everyone).

To keep an event off the public calendar, add `#hide` to its title or set
its visibility to *Private* in Google Calendar. Cancelled events are
skipped automatically.

### What visitors see when they open a session

Hovering (or tapping) a session on the website shows its time in the
visitor's own time zone, plus anything you choose to publish from the
description. Only these lines are ever read from the description (plus `Level:` and `Category:`):

```
Topic: Ordering bubble tea like a local
About: We'll practise menu words and role-play ordering at a tea shop.
Bring your own drink!
Host: Dorota
```

- `About:` can run over several lines; it stops at the first empty line or
  at the next `Something:` line.
- Links, emails, phone numbers and the Google Meet details are never
  published. Anything you don't put after `Topic:`, `About:` or `Host:`
  stays private.

### Trial sessions

**Every session is open for a trial by default** (since 24 Oct 2026): one trial per
person is enforced by email (see "Trial bookings" below), and every trial card, the calendar
pop-up and the legend say "one trial session per person". To keep a session for members
only, write `#notrial` in its description (or title). An optional topic line is shown on the trial page:

```
Topic: Tips for learning and remembering characters
```

The trial page shows the next 8 upcoming sessions (two side by side; swipe or use the arrows for more). Only
`#notrial` and the `Topic:` line are read from the description; everything
else in it (Meet links included) is ignored. Sessions that have already started can't be booked.

No payment link goes in the calendar. Every trial card uses the one Stripe
link set at the top of `trial.html`, and adds the session to it
(`client_reference_id`, e.g. `trial-2026-11-08T13-00-utc`, in UTC) so each
payment in Stripe shows which session was booked.

On the calendar, times are shown in each visitor's own time zone (they can
switch it in the menu at the top). Trial sessions get an orange "Try it" tag
that opens the trial page in a new tab.

## Files

- `Mandarin Zest — Class Calendar.html`: the page (colours, category names,
  the trial page link and the time zone menu are at the top of its script).
  Use a 1060px frame.
- `next-sessions.html`: a small strip showing the next session in the
  visitor's own time zone, for the club landing page. Options in the URL:
  `?count=3` (1 to 6 sessions, default 1), `&bg=f8dacd` (background colour; default
  transparent).
- `pricing.html`: the three plans for the club page (1 Dec 2026): Free trial (7 days, no card, "Start free" opens
  app.mandarinzest.com where an email starts the trial), Self-Study (US$10/month or US$99/year) and Club
  (US$39/month or US$390/year), with a Monthly / Yearly switch that changes the prices and Stripe links
  (`data-m` / `data-y` on the price and button). The Club app recognises these four links. Edit prices and
  bullets directly in the file. Sends its height to the page (`{mz:"height"}`) so the frame fits.
- `trial.html`: the upcoming `#trial` sessions as booking cards, for the
  trial page (price and Stripe link at the top of its script).
  Meta Pixel steps: clicking "Book my seat" sends `InitiateCheckout`, going on to Stripe sends `AddPaymentInfo`
  (the paid trial itself is `Purchase`, on the thank-you page). The widget only posts a message to the page;
  the Odoo site's <head> code injection must contain the listener, right after the pixel code:
  see `odoo-head-code.html` (the full <head> code: Meta Pixel, this listener, GA events and Stripe purchases).
  Embed with no inner scrolling (fits the email step on phones too):
  `height:max(480px, min(500px, calc((448px - 100vw) * 10000)), min(530px, calc((348px - 100vw) * 10000)))` + `scrolling="no"`.
- `hsk1-offer.html`: the HSK 1 Bundle offer with the NEWCOMER2026 code, for
  the Start Here thank-you page (all links open in a new tab; text, price and
  code are edited directly in the file).
- `downloads.html` + `downloads/`: the two free beginner PDFs and their
  covers, for the Start Here thank-you page. To update a PDF, upload the new
  file into `downloads/` with the same name.
- `whats-inside.html`: the two free guides with covers and contents (no
  download buttons), for the Start Here page above the email form.
- `banners/`: article banners for SEO posts: `shop.html` (WELCOME01),
  `club.html`, `start-here.html` and `characters-guide.html` (WELCOME01),
  `bootcamps.html` (all bootcamps; "Open now / Next cohort" line updates itself,
  300px frame) and `bootcamp.html?bootcamp=<page-address-ending>` (one
  bootcamp, filled in from its page: picture, status, dates, price; 320px frame).
  Zodiac posts: `zodiac-check.html` ("Don't know your Chinese zodiac sign?",
  cycling animals from `zodiac/`, whole card links to /your-zodiac-sign; frame
  `max(280px, min(480px, calc((600px - 100vw) * 10000)))`) and
  `zodiac-workbook.html` (compact one-row card for the Great Race workbook,
  HSK 3-4, US$8 with the shop/offers.js code; 200px frame).
  All links open in a new tab. `banners/snippets/` holds frame-free
  versions to paste straight into an Odoo Embed Code block (they always
  display in full, but text changes must be made in each article).
- `speak.html` + `promo/mz-logo.png` + `press/`: the Club landing page for the Meta ads (Odoo page /mz-club-ad). Sells the
  monthly membership (limited offer US$20 instead of US$25, Stripe monthly link; prices and links in CONFIG at the bottom),
  with the US$2.50 trial as a secondary link to the trial page. Sections: problem/promise + offer, press logos
  (ThinkChinese, Asiaglot, Jagiellonian University, Polyglot Conference, Expolingua Berlin), problem → solution,
  session screenshots strip, "$1 per session" + what's included, reviews, hosts, final offer.
  Clicks report to the Meta Pixel through the Odoo listener: Join = InitiateCheckout, trial link = ViewContent.
- `promo/club.html` and `promo/bootcamps.html`: animated promo cards with
  the mascot, linking to the club page and the bootcamps page. They fill
  any frame height (use 300px); no resize script needed.
- `promo/home-hero.html`: animated homepage hero visual (the mascot with a
  "tap me!" hint and a speech bubble that changes when tapped).
  Transparent background; scales to any frame (use about 360x400).
- `journey.html`: the homepage "Where are you on your Chinese journey?" cards
  (beginner → Start Here, HSK/TOCFL → shop, speaking → Club, level up fast →
  bootcamps). 4 in a row on desktop, swipeable on phones; use a 290px frame.
- `reviews.html` (homepage): Club members' reviews only (since 7 Nov 2026), sliding in from the side in an endless loop
  (pauses on hover or tap). Edit the REVIEWS list at the bottom of the file;
  `club: true` makes a green Club card. Use a 250px frame.
- `our-story.html`: the founders' story as a timeline for the About us page
  (10 years ago → 2020 → 2024 → 2026), no title. The line draws itself when
  it scrolls into view; swipeable on phones. Use a 300px frame.
- `founders.html` + `about/`: Antoine and Dorota cards (photo, quote, role,
  LinkedIn and Instagram, opening in a new tab) for the About us page, no title.
  Side by side on desktop, swipeable on phones. Use a 480px frame.
- `bootcamps.html` + `bootcamps.json`: the bootcamp cards for the Bootcamps
  page, built every day by `scripts/build_bootcamps.py` from every page on
  mandarinzest.com with "bootcamp" in its address. It reads the "AT A GLANCE"
  box (Dates, Time, Format, Level, Group, Early bird, Price, Club members,
  Sign up by, optional Status and Summary) and the background picture of that
  section. Missing lines or "TBD" show a grey TBD tag. Status is worked out
  from the dates (Open until "Sign up by", Waitlist when only a month is set or
  sign-up has closed, Coming soon when the dates have passed); a "Status:" line
  wins. If the box has no prices, they come from an embedded *-pricing.html
  widget's CONFIG. "Join the waitlist" opens a form that saves to the Bootcamp
  waitlist Google Sheet. Use a 720px frame.
- `waitlist.html?bootcamp=<page-address-ending>`: the same waitlist form for a
  bootcamp's own page, e.g. `?bootcamp=chinese-pronunciation-bootcamp`. Use a
  440px frame.
- `waitlist-button.html?bootcamp=<page-address-ending>`: just a "Join the
  waitlist" button. On desktop it opens the waitlist form in a small window; on
  phones in a new tab. Options: `&label=`, `&style=orange|outline|light`,
  `&align=center|left|right`. Use a 72px frame.
- `apps-script/bootcamp-waitlist.gs`: the Google Apps Script behind the
  waitlist sheet (for reference; it runs in Google, not here).
- `pronunciation-week.html`: how a Pronunciation Bootcamp week works (no
  title): onboarding call before, Mon–Fri recordings (teacher's voice, social
  media reels, C-drama scenes, street interviews and more, rotating each week),
  Saturday live class, Sunday rest, final assessment after. Days light up one by
  one; hover or tap a day. Material types are in SOURCES at the bottom. Use a
  460px frame.
- `taiwan-vs-textbook.html`: textbook vs. Taiwan word cards for the Taiwanese
  bootcamp page (4 in a row on desktop, swipeable on phones; use a 220px frame).
- `taiwan-agenda.html`: the Taiwanese bootcamp agenda by weekend, with no dates
  so it works for every cohort (3 columns on desktop, swipeable on phones; use a
  410px frame).
- `taiwan-pricing.html`: the Taiwanese bootcamp tickets (early bird, standard,
  Club). All prices, dates and Stripe links are in the CONFIG block at the
  bottom of the file. The early bird card switches itself off after
  `earlyEnds` (Taiwan time) and the standard ticket becomes the highlighted
  one. For a new cohort: update CONFIG (dates, prices, links). Use a 320px frame.
- `events.json`: generated, don't edit by hand.
- `scripts/build_events.py`: reads the feed and keeps only the safe fields.
- `.github/workflows/sync-calendar.yml`: the schedule.

Local test: `python scripts/build_events.py --ics-file some-calendar.ics`

## Chinese clothing timeline (articles)

- `fashion-timeline.html` + `fashion/f01.jpg … f21.jpg`: 21 figures of women's clothing from the Qin–Han to today,
  with dynasty bar, dates, a short explanation and the Chinese name of each style (FIGS list in the file).
  Illustrations © N. Duong (iridescentdream.com), used with permission; the credit is shown under the widget.
  `?start=9` opens on figure 9. Embed: `height:max(780px, min(900px, calc((790px - 100vw) * 1000)))` with `scrolling="no"`.

## Club reviews as message cards

- `club-reviews.html`: the Club page reviews (Nancy, Agnieszka, Allan, Debbie, Matt) shown as chat-style message cards;
  messages "arrive" one by one with a typing indicator when scrolled into view. Edit the REVIEWS list
  (`==text==` = highlighted). Four visible from 1180px with ‹ › arrows for the rest, swipe below.
  Embed: `height:740px` with `scrolling="no"` (4 cards: ~720px on wide screens and phones, less in between).

## Trial bookings (automatic invites + seat limit)

- `apps-script/trial-bookings.gs`: Google Apps Script (on the account that owns the Club calendar). Every 5 minutes it reads
  new paid trial checkouts from Stripe, adds the buyer to that session in the Club calendar (Meet access, guests can't see
  each other, no update emails to members) and emails them a confirmation with the Meet link. Log in the "Trial bookings" tab;
  set a row's Status to "refunded" to free its seat. Its web app URL tells the website how many of the 6 trial seats are taken.
- `trial.html` and the calendar read it through `SEATS_URL` and show "x seats left", "Last seat!" or "Sold out".
- The calendar's "Join as a trial" button asks for the email, checks it has never had a trial (`?check=`), then opens Stripe checkout with the email locked. The trial page does the same.
- One trial per person: trial.html asks for the email and checks it (`?check=email`) before opening Stripe with that email locked.
  Past buyers are imported into the "Past trials" tab by `setup`. A second booking that slips through (e.g. from the calendar button)
  is not invited; the buyer gets a friendly email and is refunded automatically if `REFUND_REPEATS` = yes.

## Radical game: "Shake a radical 摇部首"

`radical-game.html` + `radical-game-data.json`. The visitor shakes a mandarin ball, gets one of the 214 Kangxi radicals and writes 5 characters that contain it (typed with pinyin or handwriting input). Simplified / traditional switch (讠/言, 钅/金, 门/門…).

- A character counts when the radical appears anywhere in it (from the CJK decomposition data), in the chosen script, among the ~6,000 most common characters. Right character in the other script = "Traditional form" / "Simplified form", not counted.
- Rare radicals (fewer than 5 common characters) ask for fewer boxes; they only come up once the common ones are collected.
- 5/5 collects the radical. The collection (214 grid, tap one to play it) is saved in the visitor's browser.
- `?radical=85` opens on a radical, `&script=t` in traditional.
- **Draw mode** (handwriting): a drawing pad replaces the ball; after each stroke it suggests 6 characters (chosen script first), tap one to fill the box. Recognition runs in the browser with HanziLookupJS (`vendor/hanzilookup/`, GPL v3 code + Arphic-licensed data, ~0.8 MB loaded only when Draw is chosen). The Type/Draw choice is remembered.
- Rebuild the data: `cd scripts/radical-game && npm install hanzi opencc-js && node build.js 6000 ../../radical-game-data.json` (radicals.txt = the 214 radicals, pinyin, meaning, variant forms; needs the writing-sheets `dict.json` for pinyin and hint order).

Odoo embed (taller on phones, where the ball sits above the boxes):

```html
<iframe src="https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/radical-game.html" title="Shake a radical game" style="width:100%;height:max(780px, min(1200px, calc((1100px - 100vw) * 1000)));border:0;display:block" scrolling="no" loading="lazy"></iframe>
```

## Session screenshots strip

- `session-photos.html` + `sessions/s01–s04.jpg`: screenshots of Club sessions sliding from right to left in an endless loop
  (hover or tap pauses). Add pictures to `sessions/` (2:1, 800×400) and to the PHOTOS list in the file.
  Embed: `height:max(180px, min(250px, calc((100vw - 700px) * 1000)))` with `scrolling="no"`.

- Auto height: `speak.html` posts `{mz:"height", h}` to the Odoo page, and the site's <head> listener (same script as the
  pixel steps, see trial.html above) sets that frame's height, so text changes never need a new embed line.
  The listener: see `odoo-head-code.html`.

## Trial booked (thank-you page)

- `trial-booked.html`: the page people land on after paying for a US$2.50 trial (Stripe payment link → "After payment" →
  redirect to the Odoo page that embeds it). "You're booked!", the 3 next steps (Meet link by email within 5 minutes,
  join a few minutes early, speak up), a Contact us link, and a Club card (US$25/month → Club page).
  Embed (full page, no inner scroll): see the iframe line at the top of the file.
  The Meta Pixel "Purchase" event goes in a separate Embed Code block on the same Odoo page:
  `<script>fbq('track','Purchase',{value:2.50,currency:'USD'});</script>` (needs the pixel base code on the site).

## Live session scene

- `call-scene.html`: animated video call (host + three learners drawn as flat illustrations) where people take turns
  talking: speech bubble pops up, mouth moves, green "speaking" ring and mic bars. Blinking and small movements in
  between. Transparent background; the call keeps its shape and scales to fit the frame. Calm (no animation) for
  visitors who turn off motion. Used in the hero of `speak.html`.
  Club page embed: `<iframe src="https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/call-scene.html" title="A live Mandarin Zest Club session" scrolling="no" style="width:100%;max-width:520px;aspect-ratio:520/432;border:0;display:block;margin:0 auto"></iframe>`
  (no fixed height needed). To change what people say, edit the four bubble texts in the file.

## Club App highlight

- `club-app.html`: presents the Mandarin Zest Club App (Zest Town 18 Nov 2026; Library 22 Nov 2026). Left: "Live sessions,
  at the centre" (sessions + notes), "New · Zest Town" (streak tree, Flashcard Center, HSK Temple, Library NEW, Sticker
  Gallery, Magical Forest; Calligraphy School coming soon), "And also" pills. Right: phone with 3 screens, Sessions / Zest
  Town / Library (auto every 7 s until the visitor taps one). Zest Town = the app's town4 pixel art (118 × 266, `app/zt/`);
  Library = shelf of real book covers (`app/books/`, copied from the club-app repo icons/books) + "Continue reading".
  Resizes itself.
- Homepage: default, with a "Discover the Club ↗" button to the Club page.
  Embed: `height:max(1220px, min(2070px, calc((1000px - 100vw) * 10000)))`, `scrolling="no"`.
- Club page: `club-app.html?cta=none` (no button).
  Embed: `height:max(1150px, min(2000px, calc((1000px - 100vw) * 10000)))`, `scrolling="no"`.

## Our team (floating portraits)

- `team.html` + `team/t1–t7.png`: "Our materials are created by a team of advanced Chinese learners and native speakers",
  round portraits floating gently (each at its own pace), and a "Meet the team ↗" button to the About us page (new tab).
  Desktop: 7 in a row. Phones: 2 rows of 3 (the portrait marked `phone: false` in the TEAM list is hidden).
  Embed: `height:600px` with `scrolling="no"`.

## New HSK vocabulary page (/the-new-hsk-vocabulary-lists-2026)

- `hsk-levels.html`: interactive "New HSK 3.0 vs old HSK 2.0" table. Bars per level (HSK 3.0 by band colour, HSK 2.0 grey),
  switch "Total words" / "New at this level", tap a level for the details and "Open the HSK n vocab list ↗" (new tab).
  Phones: the details open under the chosen level. Numbers and links: LEVELS in the file. `?level=4` opens on HSK 4.
  Bottom: email capture "Get all the vocab lists from HSK 1 to 6 at once" (Start Here sheet, source `hsk-levels | all 1-6`)
  → "Download all 6 lists (ZIP)" (`downloads/hsk/New-HSK-1-to-6-Vocab-Lists-Mandarin-Zest.zip`, rebuild it when a PDF changes) + one link per PDF.
  Embed: `height:max(850px, min(1230px, calc((800px - 100vw) * 10000)))`, `scrolling="no"`.
- `hsk-pdfs.html`: "Get all the new HSK vocab lists at once". Optional level chips + email + consent → Start Here sheet
  (source `hsk-vocab-pdfs | <level>`) → download buttons appear (remembered in the browser). PDFS list in the file;
  until the PDFs are added the buttons open the level pages. `ALL_URL` = one file with everything (zip or combined PDF).
  Embed: `height:max(440px, min(590px, calc((960px - 100vw) * 10000)))`, `scrolling="no"`.
- `hsk-club.html`: dark "Now use them out loud in the Mandarin Zest Club" strip; vocab cards light up as a live chat uses them.
  "Try a session ↗" (trial page) + "Discover the Club ↗". SCENES in the file.
  Embed: `height:max(480px, min(700px, calc((960px - 100vw) * 10000)))`, `scrolling="no"`.
- `hsk-finder.html`: "Not sure which list you need?" 4 sentences (HSK 1 → 6), "Yes, I get it" / "Not really" (pinyin and
  meaning on request) → suggested list + full level test (new tab). STEPS and RESULT in the file.
  Embed: `height:max(320px, min(500px, calc((960px - 100vw) * 10000)))`, `scrolling="no"`.

## Mailing list bar (thin)

- `subscribe.html`: one-line "Stay in the loop on Chinese" bar: email + consent → Start Here sheet (source `subscribe-bar | <page>`).
  `?bg=f8dacd` for another background colour (default mint #e6f1e1).
  Embed: `height:max(86px, min(134px, calc((900px - 100vw) * 10000)))`, `scrolling="no"`.
- Blog posts: `subscribe.html?layout=blog` (narrow, stacked: title, email + button, consent).
  Embed: `height:max(146px, min(180px, calc((520px - 100vw) * 10000)))`, `scrolling="no"`.

## Google Analytics events (GA4 G-Y4ESTYK0D6)

Widgets post `{mz:"track", ga:{event, params}}` to the Odoo page; the listener in `odoo-head-code.html` sends it to GA
(GA follows the cookie banner through Odoo's consent mode). No emails or other personal data are ever sent.
- `generate_lead` (param `lead_source`): subscribe-bar, hsk-vocab-pdfs, bootcamp-waitlist, start-here, hsk-test,
  writing-sheets, stroke-order, calculator, pinyin, zhuyin
- `begin_checkout`: Club pricing cards (club-monthly / club-yearly), trial booking, writing sheets US$9
- `add_payment_info`: trial email step → Stripe (trial.html and the calendar)
- `purchase`: writing sheets (when the tool sees the payment); Club and trial through the Stripe redirect
  `?mzp=club-monthly|club-yearly|trial&sid={CHECKOUT_SESSION_ID}` on a mandarinzest.com page
- `hsk_test_complete` (hsk_level, score), `writing_sheet_made`

## Shop banner (above the products)

- `shop-banner.html` + `shop/`: "Built by advanced learners, checked by professional native teachers" on the left, the current
  discount on the right (mascot, "30% off the entire shop", dashed code, "Copy code" button). OFFERS in `shop/offers.js`:
  each offer has from/until dates (Taiwan time, both days included); outside them the REGULAR offer shows (WELCOME01, 10%).
  Halloween: HALLOWEEN26, 30%, until 31 Oct 2026. Preview another day with `?date=2026-11-01`.
  Mascot pictures: white-outlined PNGs in `shop/`.
  Embed: `height:max(150px, min(250px, calc((680px - 100vw) * 10000)))`, `scrolling="no"`, `allow="clipboard-write"`.
- Offers (codes, dates, mascots) live in `shop/offers.js`, shared by the strip, the pop-up and the blog banners
  `banners/shop.html` and `banners/characters-guide.html` (code, % in the tap-to-copy box, guide price, small seasonal mascot).
  The pasted HTML snippets in `banners/snippets/` can't update themselves and still say WELCOME01.
- `tocfl-levels.html`: TOCFL "pick your level" (Novice 1, Novice 2, Levels 1–4 free; Level 5–6 = one paid list, button to
  mandarinzest.com/shop/tocfl-level-5-vocabulary-list-67, US$6, new tab). Tap a level → details + email form → Start Here sheet
  (source "tocfl-levels | <level id>") → the PDF downloads. One email unlocks every free list on that device. Bottom: the first 6
  lists at once (ZIP, source "tocfl-levels | all 6"). Files in `downloads/tocfl/` (the paid Level 5 PDF is NOT in the repo).
  `?level=level-3` opens a level. Levels, files and price: LEVELS in the file.
  Embed: `height:max(990px, min(1540px, calc((761px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/tocfl-beyond.html`: "Go beyond the list" for the TOCFL page: TOCFL Novice 1 textbook (BOOK in the file: link, US$15,
  cover), Taiwanese Mini Bootcamp (dates, format, Club price from `bootcamps.json`; after the sign-up date it says "Next dates
  coming soon"), the Club (host photos from `hosts.json`). Whole cards are links, new tab.
  Embed: `height:max(590px, min(930px, calc((861px - 100vw) * 10000)), min(1390px, calc((561px - 100vw) * 10000)))`, `scrolling="no"`.
- `club-home.html`: homepage Club section ("Speak Chinese every week, with real people"): what you get, trial card
  (US$2.50) + membership price, and the hosts. Hosts = `hosts.json` (photo, name and the line under the name on the Club
  page's "Meet your hosts" cards, rebuilt every sync): add a card on the Club page and it appears here. Prices/links: CONFIG.
  Resizes itself ({mz:"height"}); fallback embed height `max(760px, min(1260px, calc((1000px - 100vw) * 10000)), min(1480px, calc((701px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/next-bootcamp.html`: homepage "Next bootcamp" strip. Picks the soonest bootcamp open for sign-up from `bootcamps.json`
  (picture, dates, format, level, group, early-bird/standard/Club price, "Sign up by", "Last N days" in the final week, "Also
  coming"). When nothing is open it shows the next announced one (month / dates TBD) with "Join the waitlist ↗". Resizes itself;
  fallback embed height `max(340px, min(470px, calc((1001px - 100vw) * 10000)), min(730px, calc((761px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/first-conversation.html`: last homepage block, "Your first Chinese conversation is closer than you think", with a real
  session screenshot from `sessions/` (random each visit, SHOTS list), trial button and free guide (CONFIG). Resizes itself;
  fallback embed height `max(420px, min(490px, calc((1001px - 100vw) * 10000)), min(780px, calc((761px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/characters-logic.html`: Chinese Character Bootcamp page, "Memorizing strokes one by one doesn't scale". Right side
  animates: a meaning part (green) and a sound part (orange) slide together into the character, with pinyin, meaning and a one-line
  explanation (妈 = 女 + 马, 休, 明, 晴, 好), Simplified / Traditional switch, dots + pause. Starts when scrolled into view.
  Examples: EX in the file. Resizes itself; fallback embed height `max(500px, min(745px, calc((881px - 100vw) * 10000)), min(805px, calc((481px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/characters-agenda.html`: Chinese Character Bootcamp "How it works": week strip (homework Mon–Fri, rest Sat, live Sun),
  the 3 parts (daily homework + feedback, Sunday live, 30-min 1-on-1 at the end) and the 3 weeks with each live session's topic
  and time in the visitor's time zone (+ CET / ET / Taiwan). Dates/topics: WEEKS (times in UTC). Resizes itself; fallback embed
  height `max(850px, min(1700px, calc((901px - 100vw) * 10000)), min(2090px, calc((521px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/characters-pricing.html`: Chinese Character Bootcamp "Save your spot": what's included (Unlocking Chinese Characters,
  homework + feedback, 3 live sessions, 1-on-1, materials in either script, 1 free Club session) + Club US$119 (link in Discord,
  "See the Club"), Early bird US$159 (Stripe, until 4 Dec 23:59 Taiwan time, then removed) and Standard US$189 (Stripe;
  becomes the main option after the early bird). Prices, dates, links: CONFIG. Resizes itself; fallback embed height
  `max(590px, min(880px, calc((981px - 100vw) * 10000)), min(1450px, calc((621px - 100vw) * 10000)))`, `scrolling="no"`.
- `banners/taiwan-reviews.html`: past students' reviews for the Taiwanese Mini Bootcamp page, same message-card look as
  `club-reviews.html` (3 side by side, swipe on phones, ==highlight==). Edit REVIEWS (name/place shown as "Student · Taiwanese
  Mini Bootcamp" until names are given). Resizes itself; fallback embed height `max(450px, min(600px, calc((1100px - 100vw) * 10000)))`, `scrolling="no"`.
- `club-how.html`: Club page, between the headline and the session calendar. 4 member benefits (PERKS), then "Your week in
  the Club · Speak live, practise in between": 5 clickable steps with a phone screen each (Pick sessions, Speak with the
  talking fruits, Get the notes, Practise in Zest Town with the animated town from `app/zt/`, Stay in touch: Discord,
  Magical Forest, XP, stickers). No payment step (removed 22 Nov 2026), no buttons, no FAQ. Resizes itself; fallback embed
  height `max(1260px, min(2300px, calc((901px - 100vw) * 10000)))`, `scrolling="no"`.
- `club-offer.js`: seasonal Club membership offers (CLUB_OFFERS: dates, % off, months, price, Stripe promotion code), used by
  `club-popup.html`, `club-home.html`, `pricing.html`, `trial-booked.html` and `banners/club.html`. Outside the dates every widget
  shows the regular price. Preview with `?date=2026-11-26`. Black Friday 2026: 25–30 Nov, 20% off the first 3 months (US$20),
  code BLACKFRIDAY26 (Stripe promotion code on the regular monthly link). Shop: Black Friday 50% off in `shop/offers.js`
  (code BLACKFRIDAY26, mascot `shop/mascot-blackfriday.png`).
- `banners/hsk79-pdf.html`: for the HSK 7–9 vocab list article. "Prefer it as a PDF?" → shop product (US$5, new tab),
  product picture `banners/product-hsk79.jpg`, current code from `shop/offers.js` with the discounted price.
  Embed: `height:max(335px, min(440px, calc((700px - 100vw) * 10000)))`, `scrolling="no"`, `allow="clipboard-write"`.
- Website pop-up: `shop-popup.html`: offer + code + Copy (top, dark, mascot), "Our materials" with three covers
  (PRODUCTS in the file: `shop/p-*.jpg`, cut from the shop page), "Built by advanced learners, checked by professional
  native teachers" + "Shop now ↗" (bottom). Fixed 4:5 shape that scales with the frame. (`shop-banner.html?layout=square` redirects here.)
  Embed: `width:100%;max-width:440px;aspect-ratio:4/5;border:0;display:block;margin:0 auto`, `scrolling="no"`, `allow="clipboard-write"`.

## Club pop-up (website pop-up)

- `club-popup.html`: same 4:5 card shape as `shop-popup.html`. Real session screenshot (`sessions/s02.jpg`, slow zoom, "LIVE ON
  GOOGLE MEET"), "Speak Chinese every week", three points (20+ sessions a month in small groups, sorted by level HSK 1 to
  advanced, the Club app), "US$25/month · about $1.25 a session", buttons "Try a session ↗ (US$2.50 · one per person)" →
  trial page and "Discover the Club ↗" → Club page. Price and links: CONFIG in the file.
  Embed: `width:100%;max-width:440px;aspect-ratio:4/5;border:0;display:block;margin:0 auto`, `scrolling="no"`.

## Free PDF for an email (any PDF)

- `zodiac-checker.html`: the Chinese zodiac page (mandarinzest.com/your-zodiac-sign). Birthday → animal using the exact
  Chinese New Year date (table CNY, 1900–2099) → birth chart card (year pillar 干支, yin/yang, year element and the animal's
  own element, hours, lucky numbers and colours, best matches, clash, traits, next 本命年). Two card looks, chosen by the
  visitor: Mandarin Zest and Ink & brush (traditional characters in the Yuji Syuku brush font; the font has no 雞, so that one character falls back to LXGW WenKai TC; Taiwan standard 雞, never 鷄). "Read about the X ↗" (blog post) and Download PNG (1080×1350, drawn on a canvas with the logo). The "this year / next up" band, race-order grid tags and FAQ
  answers follow today's date, so they change by themselves at every Chinese New Year. 12 animals in race order link to the
  blog posts (BLOG + post in the A list). Free PDF `downloads/zodiac/` for an email (Start Here sheet, source
  `free-pdf | zodiac | <animal>`), Club trial, FAQ. Pictures: `zodiac/` (grid, 200px), `zodiac/lg/` (card,
  400px), `zodiac/logo-*.png`. Lucky data from China Highlights (same as the blog posts). Frame resizes itself;
  fallback `height:max(3350px, calc(10600px - 600vw))`, `scrolling="no"`, `allow="clipboard-write"`.
  Test with `?date=1991-01-20&style=ink`.
- `free-pdf.html?pdf=<id>`: cover + title + email + consent → Start Here sheet (source `free-pdf | <id>`) → "Download the PDF"
  (+ "Practise them out loud: try a Club session ↗"). Remembers people who already signed up (per PDF, in the browser).
- The PDFs are listed in `downloads/free-pdfs.js` (title, text, file, cover). PDFs and covers live in `downloads/hsk/`
  (cover = page 1 rendered as JPG). Now: `hsk-1` to `hsk-6`, `phrases` (Essential Mandarin Phrases) , `adult` (Adult Vocabulary in Chinese) and `slang` (20 Chinese slang words), all in downloads/guides/. Optional `after:` = text shown after sign-up. `hsk-pdfs.html` (all lists) links to the same files.
- Embed: `height:max(265px, min(410px, calc((640px - 100vw) * 10000)))`, `scrolling="no"`.
- `peek:` instead of `cover:` shows a crop of an inside page (bigger, "INSIDE THE PDF" badge) instead of the cover.
  `100-characters` (100 Most Common Chinese Characters, HSK 1, 9 pages) uses it (`downloads/guides/peek-100-characters.jpg`
  = top of page 4). Embed for a peek widget:
  `height:max(340px, min(450px, calc((701px - 100vw) * 10000)), min(670px, calc((601px - 100vw) * 10000)))`, `scrolling="no"`.

## HSK lists page: HSK Temple + flashcards banner (19 Nov 2026)
`banners/hsk-temple-app.html`: dark green section for /the-new-hsk-vocabulary-lists-2026. "Don't just download the list.
Learn it." + 3 points (HSK Temple, Flashcard Center, live sessions) + "Discover the Club ↗" (Club page, new tab).
Right: two animated app screens (HSK Temple tiles turning green, level bar, "Add all HSK 1 words"; a flashcard flipping
with Again / Hard / Good / Easy). Words in TILES and CARDS. Pixel art from `app/zt/`. Resizes itself.
Embed: `height:max(560px, min(1010px, calc((901px - 100vw) * 10000)))`, `scrolling="no"`.

## Complete Beginner Bootcamp agenda (20 Nov 2026)
`beginner-agenda.html`: same look as `taiwan-agenda.html`, 2 weekends. W1 "Sounds & tones" (Sat: Pinyin from zero; Sun: The four
tones), W2 "Sentences & characters" (Sat: How Chinese sentences work; Sun: Your first Chinese characters). No dates, no teacher
names yet (add them in `.who`, e.g. "SATURDAY · VANESSA"). Side by side on computers, stacked below 700px. Resizes itself.
Embed: `height:max(390px, min(650px, calc((701px - 100vw) * 10000)))`, `scrolling="no"`.

## Complete Beginner Bootcamp tickets (20 Nov 2026)
`beginner-pricing.html`: copy of `taiwan-pricing.html`. Early bird US$39 (buy.stripe.com/00wbJ1eoVaLre644lT6oo0s), Standard US$59
(buy.stripe.com/14A4gz1C92eV4vu4lT6oo0t), Club members US$9 → Club page. CONFIG at the bottom: `earlyEnds` (Taiwan time) +
`earlyEndsLabel`, `registrationClosesLabel`, `seatsNote`; while they are empty the early bird stays on and no dates are shown.
After `earlyEnds` the early bird card is removed. Embed: same as the Taiwan tickets (320px; phones swipe).

## HSK 1 Intensive Bootcamp (23 Nov 2026)
- `hsk1-learn.html`: "What will you learn?" learning path, 6 modules (01 Vocabulary … 06 HSK 1 preparation) on a line with
  dots; one module at a time with a small HSK 1 example on the right (words, sentences, characters, tones, dialogue, quiz),
  auto-advances every 6 s until clicked. Then "Your learning experience" (5 points, dark green). Text in MODULES and
  EXPERIENCE. Resizes itself. Embed: `height:max(1090px, min(2000px, calc((900px - 100vw) * 10000)))`, `scrolling="no"`.
- Waitlist: `waitlist.html?bootcamp=hsk-1-intensive-bootcamp&name=HSK%201%20Intensive%20Bootcamp` (440px). `&name=` was
  added because the page isn't published yet (not in bootcamps.json). Rows go to the Bootcamp waitlist sheet.

## My account hub (24 Nov 2026)
`account-hub.html`: for the website's My account page (customer accounts, not the Club). Account-style menu on the left
(tabs on phones): Home (5-step starter checklist, saved in the browser), Stay updated (email + optional topics → Start Here
sheet, source `account-hub | topics`), Community (public Discord discord.gg/wp8WugbBaK with the 15% off note, Instagram,
YouTube, LinkedIn), The Club (session screenshots, 4 points, trial + Discover, Club offer from club-offer.js), Bootcamps
(from bootcamps.json; open → Save my spot, others → inline waitlist → Bootcamp waitlist sheet, page "account hub"),
Free tools (level test, HSK lists, stroke order, pinyin, zhuyin, calculator). Resizes itself.
Embed: `height:max(1050px, min(1400px, calc((761px - 100vw) * 10000)))`, `scrolling="no"`.

## HSK 2.0 → 3.0 Bridge (rebuilt 1 Dec 2026)
`hskmap.html` + `hskmap/words.json`. On 1 Dec 2026 the earlier "HSK Map" (25 Nov 2026) was taken down and replaced by
this new design, after app.kandedong.com told us our map looked too much like their HSK map. The old version took its layout
from theirs; this one is a different concept, written from scratch:
1. **The bridge**: a flow diagram, HSK 2.0 levels on the left, HSK 3.0 levels on the right, ribbons sized by how many
   words went from one to the other, coloured by movement (same level, harder, easier, new in 3.0, dropped). The darker
   part of a ribbon = words you ticked. Tap a ribbon to list its words.
2. **Coverage**: bars per level in both versions, and the HSK 3.0 level you match (80% of the words up to that level).
3. **The words**: cards with pinyin, meaning and a "2.0 level → 3.0 level" badge; filter by movement and by levels,
   search (hanzi, pinyin without tones, English), tick what you know, traditional toggle; each word opens in the
   Mandarin Zest Dictionary.
0. **The word map** (added back the same day at Antoine's request): one square per word, one block per level (sized by
   its words, HSK 1 top left), words inside each block sorted and coloured by movement (not by word class), solid =
   known. Drag, pinch or + / − to zoom; tap = mark known or see the word in a pop-up card; HSK 3.0 / 2.0 switch above
   the map; "⌖ map" on every word card flies to that word. No level chips and no side panels.
Quick start: "Start from the level you studied" ticks every word up to a level (2.0 or 3.0).
Progress: same storage as before (localStorage `mz-hskmap`, and email + 4-digit PIN in Supabase, table `hskmap_progress`,
RPCs `hskmap_save` / `hskmap_load`), so people keep their ticks; the first save sends the email to the Start Here sheet
(source `hsk-map | …`). Data: our HSK 3.0 list (club-app `data/hsk_words.json`, same as the HSK Temple); HSK 2.0 levels
from drkameleon/complete-hsk-vocabulary (MIT).
Embed: `hskmap.html?v=4`, `height:max(5000px, min(6900px, calc((601px - 100vw) * 10000)))`, `scrolling="no"` (it also
resizes itself).
## Seats: members + trial guests (25 Nov 2026)
`seats.js` (loaded by the calendar, `trial.html` and `trial-board.html`): a session holds 8 people max (members who tapped
"I'm in" in the Club app + trial guests), and at most 6 of them can be trial guests. Trial seats left =
min(6 − trial bookings, 8 − members going − trial bookings). Trial bookings: trial-bookings Apps Script (as before).
Members going: Supabase RPC `session_going_counts` (club-app project, counts only, keyed `trial-YYYY-MM-DDTHH-MM-utc`).
Change MAX_TOTAL / MAX_TRIAL in seats.js. The Apps Script still only checks the 6 trial seats when a payment comes in.

## Dorota's free guide (email for PDF)

- `dorota-guide.html`: "Chinese learning advice I wish someone gave me 10 years ago" (15-page PDF by Dorota). Cream card with
  pink circle (guide's look), floating cover; inside pages (p2–p4) fan out from behind on hover (phones: a peek every few
  seconds, and on tap). Lessons as tags, Dorota's photo + line, email + consent → Start Here sheet (source
  `free-pdf | dorota-guide`) → "Download the guide", Club trial link, Instagram @dorota_bolan.
  Files in `downloads/guides/` (PDF, dorota-p1–p4.jpg rendered from the PDF, avatar).
  Embed: `height:max(345px, min(470px, calc((800px - 100vw) * 10000)))`, `scrolling="no"`.

## Trial board (trial page)

- `trial-board.html`: every upcoming session open for a trial, as a board grouped by week (no swiping). "Calendar view" switch
  (off by default) that shows the regular Club calendar (same look, filters and booking pop-up; loaded with
  `?embed=trial`, which keeps the "Try it" tags on the page and sends its height back). Level filter
  (Any level / Beginner / Intermediate / Advanced / All levels), next 14 days first, "Show more sessions" adds 14 days,
  up to 2 months ahead (MAX_MONTHS in the file).
  Same booking flow as `trial.html` (email check, one trial per person, Stripe, seats left).
- Host photo on each card: `hosts.json` (name → photo), built by `scripts/build_hosts.py` from the "Meet your hosts" cards on
  mandarinzest.com/mandarin-zest-club (photo + bold name) at every calendar sync. New host = add a card there with the
  same first name as in the events' `Host:` line. Unknown names show their initial; no host shows the Mandarin Zest logo.
- Link to one session (no button on the cards, at Antoine's request; the id is the UTC start time) →
  `https://www.mandarinzest.com/mandarin-zest-club-trial-session?session=2026-11-05T22-00` (start time in UTC).
  The board pins that session at the top ("YOUR SESSION"). It reads the page address through the embed's
  `referrerpolicy="no-referrer-when-downgrade"` (no Odoo code needed), or through the `hello` line of `odoo-head-code.html`;
  with the `scrolltop` line the page also scrolls to the board. A past session shows "This session has passed".
- Height: resizes itself through the <head> listener (`{mz:"height"}`). Embed with a starting height:
  `<iframe src="…/trial-board.html" referrerpolicy="no-referrer-when-downgrade" style="width:100%;border:0;height:1700px" scrolling="no"></iframe>`.

## Chinese number converter (2 Dec 2026)
`number-converter.html` + `numbers/mascot-abacus.png` (Antoine's abacus mascot, white background removed).
Type a number (commas OK, up to 16 digits, decimals, negatives) → Chinese characters (简 / 繁), pinyin with the tone
changes of 一, Listen (browser voice) and Copy, financial characters (大写), the English reading, and "Same number,
different groups": the digits split by 3 (English) and by 4 (Chinese, coloured by 亿 / 万). "Read it as": a number,
a year (二〇二六年; in 繁 also the Minguo year, 民國115年) or phone / room (digit by digit, 1 = 幺). 10¹² = 万亿 in 简,
兆 in 繁. Below: "How numbers work in Chinese" (0–10, building numbers, units, counting in 万, the 零 rule, 二 or 两,
digit-by-digit reading, Taiwan note), then the app free trial.
Embed: `height:max(2320px, min(3150px, calc((821px - 100vw) * 10000)), min(4000px, calc((601px - 100vw) * 10000)))`,
`scrolling="no"` (it also reports its height).

## HSK Level Checker (`hsk-checker.html`, 9 Dec 2026)

A free tool page: paste any Chinese text (simplified or traditional) and see its HSK level.
- Words: `hskmap/words.json` (the same list as the HSK 2.0 → 3.0 Bridge and the app's HSK Temple). HSK 3.0 levels only (HSK 2.0 is retiring;
  the 2.0 switch was removed the same day).
- The text is cut into the fewest pieces from that list (a listed word counts 1, a character that isn't a word counts 2).
  A lone character takes the level of the easiest word it appears in; anything else (often a name) is "Beyond HSK".
- Level of the text: the lowest HSK level whose words cover at least 90% of the words in it (counting repeats).
- Shows: the level, characters / words / different words / beyond HSK, coverage per level, the text coloured by level
  (or only words above a chosen level), optional pinyin, a pop-up per word (pinyin, meaning, HSK level, link to
  dictionary.mandarinzest.com), and the word list by level with a "Copy the word list" button (tab-separated).
- App banner on top and app block at the bottom (https://app.mandarinzest.com/, new tab); clicks send
  `{mz:"track", event:"Lead"}` with lead_source "hsk-checker app top" / "hsk-checker app".
- Runs entirely in the browser; the last text is kept in localStorage `mz-hskcheck`.
- Embed: one iframe, resizes itself (`{mz:"height"}`), like the other widgets.

## Mandarin Tone Pairs (`tone-pairs.html`, 9 Dec 2026)

A free tool page: the four tones + neutral tone (pitch on a 1–5 scale), the 20 tone pairs (first syllable 1–4 × second
syllable 1–4 + neutral) with 6 common words each (120 words, `WORDS` in the page, traditional forms via OpenCC cn → tw),
a trainer per pair (pitch line drawn as the word plays, Listen / Slowly / Next word, a tip per pair), a 10-word ear test
(pick the pair you hear; mix-ups are listed and marked in the table; best score in localStorage `mz-tonepairs`) and the
tone change rules (3rd tone, 不, 一, neutral tone).
- Pitch lines include the real changes: 3+3 is drawn as 2+3, a 3rd tone before another tone stays low, the neutral tone's
  height depends on the tone before.
- Audio: the device's own Chinese voice (speechSynthesis; Antoine's choice, 9 Dec 2026), with a voice picker
  (Mainland / Taiwan voices on the device) and a note when the device has none. Swap in recordings later if we make them.
- 简/繁 switch. Deep link: `?pair=3-3` (0 or 5 = neutral).
- App banner on top and app block at the bottom; clicks send `{mz:"track", event:"Lead"}` with lead_source
  "tone-pairs app top" / "tone-pairs app". Embed: one iframe, resizes itself (`{mz:"height"}`).

## China Travel Checklist (`china-checklist/`, 20 Dec 2026)
Checklist page (`china-checklist/index.html`) plus 9 step-by-step guides (`china-checklist/guides/*.html`), built from
`china-checklist/build_guides.py` (edit the content there, then `python3 build_guides.py`). Ticks are saved in the browser.
The email box sends `free-pdf | china-checklist` to the Start Here sheet, then shows
`downloads/guides/China-Travel-Checklist-Mandarin-Zest.pdf` (printed from the checklist page with Playwright, print styles).
Embed: `<iframe src="https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/china-checklist/" title="China Travel Checklist" scrolling="no" style="width:100%;height:5200px;border:0;display:block"></iframe>` (resizes itself).
Content last checked 20 Dec 2026: re-check visa lists, payment fees, DiDi and 12306 steps every few months.
