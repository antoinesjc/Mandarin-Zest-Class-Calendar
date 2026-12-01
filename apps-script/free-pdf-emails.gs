/**
 * Mandarin Zest · welcome email for free PDF sign-ups
 *
 * Every 10 minutes: looks at new rows in the Start Here sheet (the sheet that collects the emails of the
 * website forms). The first time an email address asks for any free PDF, it gets ONE welcome email
 * (from Mandarin Zest <mandarinzest@polylocal.eu>) about the Mandarin Zest app and its 7-day free trial (no card), and
 * nothing else (since 1 Dec 2026; before: Club, bootcamps and textbooks). No attachment: people already download the PDF on the page.
 * Someone who takes 5 PDFs (5 rows) still gets the email only once. It does not touch the sheet's form script.
 *
 * Rows that were already in the sheet before `setup` ran are never emailed.
 *
 * Set up (once):
 *  1. Open the Start Here Google Sheet → Extensions → Apps Script.
 *  2. Add a new file (+ → Script), name it "free-pdf-emails", paste this whole file, save.
 *  3. Choose `setup` in the bar at the top → Run → allow the permissions.
 *  Test without waiting: run `sendTestToMe` (sends the email to the account running the script).
 *  To stop it: run `stop`.
 *
 * To edit the email: the texts are in TEXT and TOWN below (and the layout in buildEmail).
 */

var SITE = 'https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/';   // only read by the script, never shown in the email
var STATUS_HEAD = 'Welcome email';
// Click tracking: every link goes through this redirect first (Supabase edge function "go"), which notes the click
// under a random id (the "Click ID" column, no email address leaves the sheet) and opens the page right away.
// The "Clicked" column is filled in from it every 10 minutes. Set to '' to switch tracking off.
var GO = 'https://eypehvhcqzhwssydvrhn.supabase.co/functions/v1/go';
var RID = '';   // id of the email being built

/* ═══ TEXTS (edit freely; write \' for an apostrophe) ═══ */
var TEXT = {
  subject: 'Your free week in Zest Town',
  hello: 'Hi,',
  intro: 'Thanks for %PDF% from Mandarin Zest! The best way to make it stick: practise it a little every day in our app. You can use all of it free for 7 days, no card needed.',
  heroTag: '7 DAYS FREE · NO CARD NEEDED',
  heroTitle: 'Learn Chinese in Zest Town',
  heroText: 'The Mandarin Zest app turns your study time into a little pixel town. Every building trains a different skill, and everything you learn ends up in the same flashcards.',
  trialButton: 'Start my free week',
  tourLink: 'Take the app tour',
  townTitle: 'What\'s in town',
  after: 'Sign up with your email in the app and start right away. After the 7 days, keep going with Self-Study from US$10 a month, or the Club with live speaking sessions from US$39 a month. Cancel anytime.',
  ctaTitle: 'Ready for your first day?',
  outro: 'Questions? Just reply to this email, it comes straight to us.',
  sign: '加油！<br>The Mandarin Zest team',
  footer: 'You\'re receiving this one-time email because you used one of our free resources on mandarinzest.com.'
};
var LINKS = {
  app: 'https://app.mandarinzest.com',                          // the app: sign up = 7-day free trial
  tour: 'https://www.mandarinzest.com/mandarin-zest-app',       // the app page on the website
  plans: 'https://www.mandarinzest.com/mandarin-zest-club'      // plans (Self-Study / Club)
};
// Zest Town buildings shown in the email (pictures from the app, enlarged in app/zt/email/)
var TOWN = [
  { img: 'library.png', name: 'Library', text: 'Graded readers and workbooks from HSK 1 to 6. Tap any word to add it to your flashcards.' },
  { img: 'house.png', name: 'Flashcard Center', text: 'Smart flashcards that bring words back right before you forget them.' },
  { img: 'temple.png', name: 'HSK Temple', text: 'Every New HSK 1–9 word, how well you know each one, and a map of your progress.' },
  { img: 'callig.png', name: 'Calligraphy School', text: 'Watch any character\'s strokes and practise writing it.' },
  { img: 'arcade.png', name: 'Arcade', text: 'Learning games, like Character Clash <span style="white-space:nowrap">字妖大战</span>: beat ink monsters by picking the right meaning.' },
  { img: 'post.png', name: 'Post Office', text: 'Write short letters in Chinese to other learners, and get letters back.' },
  { img: 'tree-5.png', name: 'Streak tree', text: 'Study a little each day and watch a seed grow into an orange tree.' }
];

/* ═══ which sign-ups count as "free PDF" (start of the source written by each widget) ═══ */
var PDF_SOURCES = [
  ['free-pdf | hsk-', 'downloading the HSK vocabulary list'], ['free-pdf | phrases', 'downloading the Essential Mandarin Phrases guide'],
  ['free-pdf | adult', 'downloading the Adult Vocabulary booklet'], ['free-pdf | slang', 'downloading the Chinese slang guide'],
  ['free-pdf | zodiac', 'downloading the Chinese Zodiac vocabulary guide'], ['free-pdf | radicals', 'downloading the 214 radicals list'],
  ['free-pdf | huang', 'downloading the huáng writing guide'], ['free-pdf | 100-characters', 'downloading the 100 most common characters'],
  ['free-pdf | countries', 'downloading the Countries of the World list'], ['free-pdf | dorota-guide', 'downloading Dorota\'s learning guide'], ['free-pdf', 'downloading our free PDF'],
  ['hsk-vocab-pdfs', 'downloading the HSK vocabulary lists'], ['hsk-levels | all', 'downloading the HSK vocabulary lists'],
  ['tocfl-levels', 'downloading the TOCFL vocabulary lists'], ['start-here', 'downloading our beginner pack'],
  ['hsk-map', 'using our HSK Map']
];
function pdfName(source) {
  var s = String(source || '').trim().toLowerCase();
  for (var i = 0; i < PDF_SOURCES.length; i++) if (s.indexOf(PDF_SOURCES[i][0]) === 0) return PDF_SOURCES[i][1];
  return null;
}

/* ---------- the timer ---------- */
function sendPdfEmails() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var sh = startHereSheet(), cols = columns(sh), last = sh.getLastRow();
    if (last < 2) return;
    var data = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
    var done = {};   // emails that already got the welcome email
    for (var r = 1; r < data.length; r++) if (/^sent/i.test(String(data[r][cols.status - 1] || ''))) done[String(data[r][cols.email - 1]).trim().toLowerCase()] = 1;
    var budget = 40;   // max 40 per run, far below Gmail's daily limit
    for (var i = 1; i < data.length; i++) {
      var st0 = String(data[i][cols.status - 1] || '');
      if (st0 && !(st0 === 'not a PDF' && pdfName(data[i][cols.source - 1]))) continue;   // rows skipped before a source was added get another chance
      var email = String(data[i][cols.email - 1] || '').trim().toLowerCase(), name = pdfName(data[i][cols.source - 1]);
      var cell = sh.getRange(i + 1, cols.status);
      if (!name) { cell.setValue('not a PDF'); continue; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { cell.setValue('bad email'); continue; }
      if (done[email]) { cell.setValue('already welcomed'); continue; }
      if (budget <= 0) break;
      try {
        var rid = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
        sendWelcome(email, name, rid);
        done[email] = 1; budget--;
        cell.setValue('sent ' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm'));
        sh.getRange(i + 1, cols.rid).setValue(rid);
      } catch (e) {
        cell.setValue('error: ' + String(e.message || e).slice(0, 120));
      }
    }
    try { updateClicks(sh, cols); } catch (e) { Logger.log('clicks: ' + e); }
  } finally { lock.releaseLock(); }
}

// Fills the "Clicked" column: which links each person clicked, and when (Taiwan time). Last 120 days of emails.
function updateClicks(sh, cols) {
  if (!GO) return;
  var last = sh.getLastRow(); if (last < 2) return;
  var data = sh.getRange(1, 1, last, sh.getLastColumn()).getValues(), rows = {}, rids = [];
  var since = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), 'Asia/Taipei', 'yyyy-MM-dd');
  for (var i = 1; i < data.length; i++) {
    var rid = String(data[i][cols.rid - 1] || ''), st = String(data[i][cols.status - 1] || '');
    if (!rid || !/^sent /.test(st) || st.slice(5, 15) < since) continue;
    rows[rid] = i; rids.push(rid);
  }
  for (var b = 0; b < rids.length; b += 500) {
    var res = UrlFetchApp.fetch(GO, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ rids: rids.slice(b, b + 500) }), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return;
    var byRid = {};
    JSON.parse(res.getContentText()).forEach(function (c) {
      var key = c.l, list = byRid[c.r] = byRid[c.r] || [];
      if (list.some(function (x) { return x.l === key; })) return;   // first click on each link only
      list.push({ l: key, t: Utilities.formatDate(new Date(c.t), 'Asia/Taipei', 'd MMM HH:mm') });
    });
    Object.keys(byRid).forEach(function (rid) {
      var txt = byRid[rid].map(function (x) { return x.l + ' (' + x.t + ')'; }).join(', '), i = rows[rid];
      if (String(data[i][cols.clicked - 1] || '') !== txt) sh.getRange(i + 1, cols.clicked).setValue(txt);
    });
  }
}

/* ---------- the email ---------- */
function sendWelcome(email, pdfLabel, rid) {
  RID = rid || '';
  var imgs = {};
  ['town8-wide.png'].concat(TOWN.map(function (t) { return t.img; })).forEach(function (f) {
    try { imgs['zt_' + f.replace(/\W/g, '_')] = UrlFetchApp.fetch(SITE + 'app/zt/email/' + f).getBlob().setName(f); } catch (e) {}
  });
  var opts = { to: email, subject: TEXT.subject, htmlBody: buildEmail(pdfLabel, imgs), inlineImages: imgs };
  try { mzSend(opts); } finally { RID = ''; }
}

// Adds Google Analytics tags to a link, so GA shows visits from this email and which link was clicked
// (Acquisition → Traffic acquisition: source "welcome-email"; utm_content = the link).
function tag(url, content) {
  var slug = String(content).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  var full = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'utm_source=welcome-email&utm_medium=email&utm_campaign=free-pdf-welcome&utm_content=' + slug;
  if (!GO || !RID) return full;
  return GO + '?r=' + RID + '&l=' + slug + '&u=' + encodeURIComponent(full);
}
function buildEmail(pdfLabel, imgs) {
  imgs = imgs || {};
  var zt = function (f) { var k = 'zt_' + f.replace(/\W/g, '_'); return imgs[k] ? 'cid:' + k : ''; };
  var ink = '#2a2420', muted = '#5c4f47', orange = '#f37a48';
  var btn = function (href, label) { return '<a href="' + href + '" style="display:inline-block;background:' + orange + ';color:' + ink + ';text-decoration:none;font-weight:bold;font-size:16px;padding:13px 26px;border-radius:999px">' + label + '</a>'; };
  var p = function (t, extra) { return '<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:' + ink + ';' + (extra || '') + '">' + t + '</p>'; };

  var hero = '<tr><td style="padding:22px;background:#173f17;border-radius:18px;color:#fff">' +
    (zt('town8-wide.png') ? '<img src="' + zt('town8-wide.png') + '" alt="Zest Town, the map of the Mandarin Zest app" width="516" style="display:block;width:100%;max-width:516px;height:auto;border-radius:12px;margin:0 0 16px;image-rendering:pixelated">' : '') +
    '<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:#9fd49f;margin-bottom:4px">' + TEXT.heroTag + '</div>' +
    '<h2 style="margin:0 0 8px;font-size:23px;color:#fff">' + TEXT.heroTitle + '</h2>' +
    '<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#fff">' + TEXT.heroText + '</p>' +
    btn(tag(LINKS.app, 'trial-button'), TEXT.trialButton) +
    '&nbsp;&nbsp;<a href="' + tag(LINKS.tour, 'app-tour') + '" style="color:#fff;font-size:14px;font-weight:bold">' + TEXT.tourLink + '</a>' +
    '</td></tr>';

  var town = '<tr><td style="padding:14px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e6f1e1;border-radius:18px"><tr><td style="padding:20px">' +
    '<h2 style="margin:0 0 8px;font-size:19px;line-height:1.25;color:' + ink + '">' + TEXT.townTitle + '</h2>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    TOWN.map(function (t) {
      return '<tr><td width="44" valign="top" style="padding:6px 8px 6px 0">' + (zt(t.img) ? '<img src="' + zt(t.img) + '" alt="" width="38" style="display:block;width:38px;height:auto;image-rendering:pixelated">' : '') + '</td>' +
        '<td valign="top" style="padding:6px 0;font-size:14px;line-height:1.45;color:' + ink + '"><b>' + t.name + '</b><br><span style="color:' + muted + '">' + t.text + '</span></td></tr>';
    }).join('') +
    '</table></td></tr></table></td></tr>';

  var cta = '<tr><td style="padding:26px 4px 0;text-align:center">' +
    '<h2 style="margin:0 0 8px;font-size:21px;line-height:1.25;color:' + ink + '">' + TEXT.ctaTitle + '</h2>' +
    p(TEXT.after, 'color:' + muted + ';text-align:center') +
    '<p style="margin:4px 0 0">' + btn(tag(LINKS.app, 'trial-button-2'), TEXT.trialButton) + '</p>' +
    '<p style="margin:12px 0 0;font-size:14px"><a href="' + tag(LINKS.plans, 'plans') + '" style="color:#a8431a;font-weight:bold">Compare the plans →</a></p></td></tr>';

  return '<div style="background:#fffaf6;padding:20px 10px;font-family:Arial,Helvetica,sans-serif">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto"><tbody>' +
    '<tr><td style="padding:0 4px 18px">' + p(TEXT.hello) + p(TEXT.intro.replace('%PDF%', pdfLabel)) + '</td></tr>' +
    hero + town + cta +
    '<tr><td style="padding:26px 4px 0">' + p(TEXT.outro) + p(TEXT.sign) +
    '<p style="margin:18px 0 0;padding-top:10px;border-top:1px solid #ecdcd2;font-size:12px;color:#8a7b72">' + TEXT.footer + '</p></td></tr>' +
    '</tbody></table></div>';
}

/* ---------- set up / test / stop ---------- */
function setup() {
  var sh = startHereSheet(), cols = columns(sh), last = sh.getLastRow();
  if (last >= 2) {
    var rng = sh.getRange(2, cols.status, last - 1, 1), v = rng.getValues();
    for (var i = 0; i < v.length; i++) if (!v[i][0]) v[i][0] = 'before automation';
    rng.setValues(v);
  }
  stop();
  ScriptApp.newTrigger('sendPdfEmails').timeBased().everyMinutes(10).create();
  var aliasOk = false; try { aliasOk = GmailApp.getAliases().indexOf(FROM) >= 0; } catch (e) {}
  var resend = !!PropertiesService.getScriptProperties().getProperty('RESEND_KEY');
  Logger.log('Ready. Sheet "' + sh.getName() + '": email in column ' + cols.email + ', source in column ' + cols.source + ', status in column ' + cols.status + '. ' +
    (resend ? 'Emails go out through Resend as ' + RESEND_FROM + ', replies to ' + FROM + '.' : aliasOk ? 'Emails will come from ' + FROM + ' (Gmail).' : 'WARNING: ' + FROM + ' is not under "Send mail as" for ' + Session.getEffectiveUser().getEmail() + ', emails will come from that account.'));
}
function sendTestToMe() {
  sendWelcome(Session.getEffectiveUser().getEmail(), 'downloading the New HSK 1 vocabulary list');
  Logger.log('Test sent to ' + Session.getEffectiveUser().getEmail());
}
function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendPdfEmails') ScriptApp.deleteTrigger(t); });
}

/* ---------- helpers ---------- */
// The tab holding the emails: the first tab whose header row has an "email" column (or set SHEET_TAB in Script properties).
function startHereSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var name = PropertiesService.getScriptProperties().getProperty('SHEET_TAB');
  if (name && ss.getSheetByName(name)) return ss.getSheetByName(name);
  var tabs = ss.getSheets();
  for (var i = 0; i < tabs.length; i++) {
    var head = tabs[i].getRange(1, 1, 1, Math.max(1, tabs[i].getLastColumn())).getValues()[0].join('|').toLowerCase();
    if (head.indexOf('email') >= 0) return tabs[i];
  }
  return tabs[0];
}
// Finds the email / source columns by their header (falls back to looking at the data), adds the status column.
function columns(sh) {
  var lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var c = { email: 0, source: 0, status: 0, rid: 0, clicked: 0 };
  head.forEach(function (h, i) {
    if (h === STATUS_HEAD.toLowerCase() || h === 'pdf email') { if (!c.status) c.status = i + 1; return; }
    if (h === 'click id') { c.rid = i + 1; return; }
    if (h === 'clicked') { c.clicked = i + 1; return; }
    if (!c.email && h.indexOf('email') >= 0) c.email = i + 1;
    if (!c.source && h.indexOf('source') >= 0) c.source = i + 1;
  });
  if (!c.email || !c.source) {   // no headers: guess from the latest row
    var row = sh.getRange(Math.max(2, sh.getLastRow()), 1, 1, lastCol).getValues()[0];
    row.forEach(function (v, i) {
      v = String(v).trim();
      if (!c.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) c.email = i + 1;
      else if (!c.source && (/\|/.test(v) || /^start-here/.test(v))) c.source = i + 1;
    });
  }
  if (!c.email || !c.source) throw new Error('Could not find the email and source columns. Give them a header ("Email", "Source") in row 1.');
  if (!c.status) { c.status = ++lastCol; sh.getRange(1, c.status).setValue(STATUS_HEAD).setFontWeight('bold'); }
  if (!c.clicked) { c.clicked = ++lastCol; sh.getRange(1, c.clicked).setValue('Clicked').setFontWeight('bold'); }
  if (!c.rid) { c.rid = ++lastCol; sh.getRange(1, c.rid).setValue('Click ID').setFontWeight('bold'); }
  return c;
}

/* ---------- sender ----------
 * With Resend (from 1 Dec 2026): put your Resend API key in Project Settings → Script properties as RESEND_KEY
 * (you add it yourself; it never goes in this file). Emails then go out through Resend as RESEND_FROM below
 * (mandarinzest.com is verified in Resend), replies go to FROM. Without the key: Gmail, as before.
 * Resend also shows every email (delivered, bounced, opened) in its dashboard under Emails. */
var FROM = 'mandarinzest@polylocal.eu';                      // reply-to, and the Gmail sender when Resend isn't set up
var RESEND_FROM = 'Mandarin Zest <contact@mandarinzest.com>';  // sender through Resend
function mzSend(o) {
  var text = String(o.htmlBody || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|tr|h2)>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  var key = PropertiesService.getScriptProperties().getProperty('RESEND_KEY');
  if (key) {
    var body = { from: RESEND_FROM, to: [o.to], reply_to: FROM, subject: o.subject, html: o.htmlBody, text: text, tags: [{ name: 'kind', value: 'free_pdf_welcome' }] };
    var att = [];
    Object.keys(o.inlineImages || {}).forEach(function (cid) {   // pictures shown inside the email (cid:…)
      var b = o.inlineImages[cid];
      att.push({ filename: b.getName() || cid + '.png', content: Utilities.base64Encode(b.getBytes()), content_type: b.getContentType() || 'image/png', content_id: cid });
    });
    (o.attachments || []).forEach(function (b) { att.push({ filename: b.getName(), content: Utilities.base64Encode(b.getBytes()) }); });
    if (att.length) body.attachments = att;
    var res = UrlFetchApp.fetch('https://api.resend.com/emails', { method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + key, 'Idempotency-Key': (RID || Utilities.getUuid()) + '-' + o.to }, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (res.getResponseCode() >= 300) throw new Error('Resend ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
    return;
  }
  var opts = { htmlBody: o.htmlBody, name: o.name || 'Mandarin Zest', replyTo: FROM };
  if (o.attachments) opts.attachments = o.attachments;
  if (o.inlineImages) opts.inlineImages = o.inlineImages;
  try { if (GmailApp.getAliases().indexOf(FROM) >= 0) opts.from = FROM; } catch (e) {}
  GmailApp.sendEmail(o.to, o.subject, text, opts);
}
