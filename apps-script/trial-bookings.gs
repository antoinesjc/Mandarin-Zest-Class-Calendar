/**
 * Mandarin Zest · Club trial bookings
 *
 * Every 5 minutes: finds new paid US$2.50 trial bookings in Stripe, adds the buyer to that session in the
 * Club Google Calendar (so the Meet lets them in) and emails them the Meet link, in their own time zone when the
 * booking button passed it. About an hour after the session, a thank-you email invites them to join the Club. Also tells the website how
 * many trial seats are left (max 6 per session), so the "Book my seat" button can switch to "Sold out".
 *
 * Set up (once):
 *  1. In this Apps Script project: Services (+) → add "Google Calendar API".
 *  2. Project Settings → Script properties:
 *       STRIPE_KEY     your Stripe restricted key (rk_live_…), read access to Checkout Sessions
 *       TRIAL_LINK_ID  plink_… id of the trial payment link
 *       CALENDAR_ID    the Club calendar's ID (Google Calendar → Settings → the calendar → "Calendar ID")
 *       NOTIFY_EMAIL   where problems are reported (your email)
 *       REFUND_REPEATS optional: "yes" = automatically refund someone who books a second trial
 *                      (the Stripe key then also needs WRITE access to Refunds)
 *  3. Run the `setup` function once (it creates the timer and the "Trial bookings" tab).
 *  4. Deploy → New deployment → Web app → Execute as Me → Anyone. Send the URL to Claude/the website.
 */

var MAX_SEATS = 6;
var TAB = 'Trial bookings';
var PAST = 'Past trials';           // emails of everyone who bought a trial before this script (filled by setup)
var HEAD = ['Session', 'Start (UTC)', 'Session title', 'Email', 'Name', 'Stripe checkout', 'Paid at', 'Status', 'Done at', 'Thank-you sent'];
var IMG = 'https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/';   // pictures in the emails
var CLUB_MONTHLY = 'https://buy.stripe.com/5kQ8wPcgNf1H1ji19H6oo0A';   // same links as pricing.html
var APP_URL = 'https://app.mandarinzest.com';
var THANKS_AFTER_MIN = 60;   // thank-you email this many minutes after the session ends

/* ---------- website: seats taken per session, and "has this email had a trial?" ---------- */
function doGet(e) {
  var check = e && e.parameter && e.parameter.check;
  if (check) {
    return ContentService.createTextOutput(JSON.stringify({ used: hadTrial(String(check).trim().toLowerCase()) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var rows = tab().getDataRange().getValues().slice(1);
  var taken = {};
  rows.forEach(function (r) { if (r[0] && String(r[7]).indexOf('invited') === 0) taken[r[0]] = (taken[r[0]] || 0) + 1; });  // set Status to "refunded" to free a seat
  return ContentService.createTextOutput(JSON.stringify({ max: MAX_SEATS, taken: taken, updated: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- run once ---------- */
function setup() {
  tab();
  // Bookings from the last 12 hours are handled too (e.g. a test made before running setup);
  // everyone who paid before that goes to "Past trials" and can't book again.
  var p = PropertiesService.getScriptProperties();
  var since = Number(p.getProperty('SINCE') || 0) || Math.floor(Date.now() / 1000) - 12 * 3600;
  p.setProperty('SINCE', String(since));
  importPastTrials(since);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'processBookings') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('processBookings').timeBased().everyMinutes(5).create();
  processBookings();
  console.log('Ready ✓ Checking Stripe every 5 minutes.');
}

/* ---------- every 5 minutes ---------- */
function processBookings() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    var p = PropertiesService.getScriptProperties();
    var since = Number(p.getProperty('SINCE') || 0);
    var link = p.getProperty('TRIAL_LINK_ID');
    var list = stripe('checkout/sessions?limit=100' + (link ? '&payment_link=' + encodeURIComponent(link) : '') + (since ? '&created%5Bgte%5D=' + since : ''));
    if (!list || !list.data) { problem('Stripe did not answer: ' + LAST_STRIPE_ERROR); return; }
    var sh = tab();
    var done = {};
    sh.getDataRange().getValues().slice(1).forEach(function (r) { done[r[5]] = true; });

    list.data.slice().reverse().forEach(function (cs) {                 // oldest first
      if ((cs.payment_status !== 'paid' && cs.payment_status !== 'no_payment_required') || done[cs.id]) return;   // no_payment_required = 100% coupon
      var fullRef = String(cs.client_reference_id || ''), ref = fullRef.split('-tz-')[0], tz = refTz(fullRef);   // "trial-…-utc-tz-Europe--Berlin"
      var email = String((cs.customer_details && cs.customer_details.email) || cs.customer_email || '').toLowerCase();
      var name = (cs.customer_details && cs.customer_details.name) || '';
      var start = parseRef(ref);
      var row = [ref, start || '', '', email, name, cs.id, new Date(cs.created * 1000), '', new Date()];
      if (!start || !email) { row[7] = 'check by hand'; sh.appendRow(row); notify('Trial booking needs a look', 'A paid trial booking has no session or email.\nStripe checkout: ' + cs.id + '\nReference: ' + ref + '\nEmail: ' + email); return; }
      var ev;
      try { ev = findEvent(start); } catch (err) { problem('Google Calendar error: ' + err.message + ' (is the "Google Calendar API" service added, and is CALENDAR_ID right?)'); throw err; }
      if (!ev) { row[7] = 'session not found'; sh.appendRow(row); notify('Trial booking: session not found', email + ' paid for the trial session at ' + start.toISOString() + ' (UTC), but there is no event at that time in the Club calendar. Please invite them by hand or refund.\nStripe checkout: ' + cs.id); return; }
      row[2] = ev.summary || '';
      // One trial per person: a second booking with the same email is not invited.
      if (hadTrial(email)) {
        row[7] = 'repeat trial';
        var refunded = refundRepeat(cs);
        if (refunded) row[7] = 'repeat trial (refunded)';
        sh.appendRow(row);
        sendRepeatEmail(email, name, refunded, cs.id);
        notify('Second trial booking', email + ' already had a trial session and booked "' + (ev.summary || '') + '" (' + start.toISOString() + ' UTC). They were not invited' + (refunded ? ' and were refunded automatically.' : '. Please refund them in Stripe (checkout ' + cs.id + ').'));
        return;
      }
      var taken = sh.getDataRange().getValues().slice(1).filter(function (r) { return r[0] === ref && String(r[7]).indexOf('invited') === 0; }).length;
      addGuest(ev, email);
      sendConfirmation(email, name, ev, start, cs.id, tz);
      row[7] = taken >= MAX_SEATS ? 'invited (over ' + MAX_SEATS + ' seats)' : 'invited';
      sh.appendRow(row);
      if (taken >= MAX_SEATS) notify('Trial session over ' + MAX_SEATS + ' seats', email + ' booked "' + (ev.summary || '') + '" (' + start.toISOString() + ' UTC) just as it filled up. They are invited; you may want to check the group size.');
    });
    sendThankYous();
  } finally { lock.releaseLock(); }
}

/* ---------- one trial per person ---------- */
function hadTrial(email) {
  if (!email) return false;
  var booked = tab().getDataRange().getValues().slice(1).some(function (r) { return String(r[3]).toLowerCase() === email && String(r[7]).indexOf('invited') === 0; });
  if (booked) return true;
  var past = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PAST);
  if (!past || past.getLastRow() < 1) return false;
  return past.getRange(1, 1, past.getLastRow(), 1).getValues().some(function (r) { return String(r[0]).trim().toLowerCase() === email; });
}
// Everyone who paid for a trial before this script started (so they can't book a second one either).
function importPastTrials(before) {
  var link = PropertiesService.getScriptProperties().getProperty('TRIAL_LINK_ID');
  if (!link) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(PAST) || ss.insertSheet(PAST);
  var have = {};
  if (sh.getLastRow() === 0) sh.appendRow(['Email (had a trial before)']);
  sh.getDataRange().getValues().forEach(function (r) { have[String(r[0]).toLowerCase()] = true; });
  var after = '', rows = [];
  for (var page = 0; page < 20; page++) {
    var list = stripe('checkout/sessions?limit=100&payment_link=' + encodeURIComponent(link) + (after ? '&starting_after=' + after : ''));
    if (!list || !list.data || !list.data.length) break;
    list.data.forEach(function (cs) {
      var em = String((cs.customer_details && cs.customer_details.email) || cs.customer_email || '').toLowerCase();
      if (before && cs.created >= before) return;          // recent bookings are handled by processBookings
      if (cs.payment_status === 'paid' && em && !have[em]) { have[em] = true; rows.push([em]); }
    });
    if (!list.has_more) break;
    after = list.data[list.data.length - 1].id;
  }
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 1).setValues(rows);
  console.log('Past trial emails imported: ' + rows.length);
}
function refundRepeat(cs) {
  var p = PropertiesService.getScriptProperties();
  if (String(p.getProperty('REFUND_REPEATS') || '').toLowerCase() !== 'yes' || !cs.payment_intent) return false;
  var res = UrlFetchApp.fetch('https://api.stripe.com/v1/refunds', {
    method: 'post', headers: { Authorization: 'Bearer ' + p.getProperty('STRIPE_KEY') },
    payload: { payment_intent: cs.payment_intent, reason: 'duplicate' }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) { console.warn('Refund failed ' + res.getContentText().slice(0, 300)); return false; }
  return true;
}
function sendRepeatEmail(email, name, refunded, key) {
  var first = String(name || '').split(' ')[0];
  mzSend({
    to: email, name: 'Mandarin Zest', key: key, kind: 'trial_repeat',
    subject: 'About your Mandarin Zest Club trial booking',
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#2a2420;line-height:1.5;max-width:520px">' +
      '<p>' + (first ? 'Hi ' + first + ',' : 'Hi,') + '</p>' +
      '<p>Thanks for booking again! Trial sessions are one per person, and our records show you already had yours, so we couldn\'t add you to this session.' +
      (refunded ? ' Your US$2.50 has been refunded; it can take a few days to show on your card.' : ' We\'ll refund your US$2.50 within a few days.') + '</p>' +
      '<p>If you enjoyed it, the Club gives you as many speaking sessions as you like every week, plus access to the Mandarin Zest Club App: your sessions, notes and progress in one place.</p>' +
      '<p><a href="https://www.mandarinzest.com/mandarin-zest-club" style="background:#f37a48;color:#2a2420;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:999px;display:inline-block">See the Club</a></p>' +
      '<p>加油！<br>Mandarin Zest</p></div>'
  });
}

/* ---------- helpers ---------- */
function tab() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
  if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); }
  else if (!sh.getRange(1, HEAD.length).getValue()) sh.getRange(1, HEAD.length).setValue(HEAD[HEAD.length - 1]);
  return sh;
}
// The booking buttons add the visitor's time zone: "-tz-Europe--Berlin" (Stripe references can't contain "/").
function refTz(ref) {
  var m = String(ref).split('-tz-')[1];
  if (!m) return '';
  var z = m.replace(/--/g, '/');
  if (!/^[A-Za-z]+(\/[A-Za-z0-9_+\-]+)+$/.test(z) && z !== 'UTC') return '';
  try { Utilities.formatDate(new Date(), z, 'HH'); return z; } catch (e) { return ''; }
}
function parseRef(ref) {
  var m = ref.match(/trial-(\d{4})-(\d\d)-(\d\d)T(\d\d)-(\d\d)-utc/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) : null;
}
function calId() { return PropertiesService.getScriptProperties().getProperty('CALENDAR_ID') || 'primary'; }
function findEvent(start) {
  var res = Calendar.Events.list(calId(), {
    timeMin: new Date(start.getTime() - 60000).toISOString(),
    timeMax: new Date(start.getTime() + 60000).toISOString(),
    singleEvents: true, maxResults: 10
  });
  return (res.items || []).filter(function (e) {
    return e.start && e.start.dateTime && Math.abs(new Date(e.start.dateTime) - start) < 60000 && e.status !== 'cancelled';
  })[0] || null;
}
function addGuest(ev, email) {
  var attendees = (ev.attendees || []).slice();
  if (!attendees.some(function (a) { return String(a.email).toLowerCase() === email; })) attendees.push({ email: email });
  // sendUpdates 'none': members are not emailed about each new guest; we send our own confirmation instead.
  Calendar.Events.patch({ attendees: attendees, guestsCanSeeOtherGuests: false }, calId(), ev.id, { sendUpdates: 'none' });
}
function fmt(d, tz) { return Utilities.formatDate(d, tz, "EEE d MMM, HH:mm"); }
function cityOf(tz) { return String(tz).split('/').pop().replace(/_/g, ' '); }
function esc(t) { return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// shared email frame: cream background, white card, logo on top
function frame(inner) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fdf1ea;padding:24px 0;font-family:Arial,Helvetica,sans-serif;color:#2a2420"><tr><td align="center">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden">' +
    '<tr><td style="padding:22px 28px 0"><img src="' + IMG + 'brand/logo-wordmark.png" width="170" alt="Mandarin Zest" style="display:block;width:170px;height:auto"></td></tr>' +
    inner + '</table><div style="font-size:12px;color:#8a7d74;margin-top:14px">Mandarin Zest · <a href="https://www.mandarinzest.com" style="color:#8a7d74">mandarinzest.com</a></div></td></tr></table>';
}
function sendConfirmation(email, name, ev, start, key, tz) {
  var meet = ev.hangoutLink || ((ev.conferenceData && ev.conferenceData.entryPoints || []).filter(function (x) { return x.entryPointType === 'video'; })[0] || {}).uri || '';
  var first = esc(String(name || '').split(' ')[0]), title = esc(ev.summary || 'Trial session');
  var when;
  if (tz) {
    when = '<div style="font-size:24px;font-weight:bold;line-height:1.25">' + Utilities.formatDate(start, tz, "EEEE d MMMM, HH:mm") + '</div>' +
      '<div style="font-size:13.5px;color:#cfe5c7;margin-top:4px">Your time (' + esc(cityOf(tz)) + ') · 45 minutes · on Google Meet · small group</div>' +
      '<div style="font-size:12.5px;color:#9cc58e;margin-top:8px">Taipei ' + Utilities.formatDate(start, 'Asia/Taipei', 'HH:mm') + ' · New York ' + Utilities.formatDate(start, 'America/New_York', 'HH:mm') + ' · UTC ' + Utilities.formatDate(start, 'UTC', 'HH:mm') + '</div>';
  } else {
    var line = function (lab, z) { return '<tr><td style="color:#b9dcae;padding-right:14px">' + lab + '</td><td><b>' + fmt(start, z) + '</b></td></tr>'; };
    when = '<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.7;color:#ffffff">' +
      line('Central Europe', 'Europe/Brussels') + line('New York', 'America/New_York') + line('Taipei', 'Asia/Taipei') + line('UTC', 'UTC') + '</table>' +
      '<div style="font-size:13px;color:#cfe5c7;margin-top:6px">45 minutes · on Google Meet · small group</div>';
  }
  var tip = function (icon, t) { return '<tr><td valign="top" style="padding:4px 10px 4px 0">' + icon + '</td><td style="padding:4px 0">' + t + '</td></tr>'; };
  var html = frame(
    '<tr><td style="padding:18px 28px 0"><div style="font-size:26px;font-weight:bold;line-height:1.2">You\'re booked' + (first ? ', ' + first : '') + '! 🍊</div>' +
    '<p style="font-size:15px;line-height:1.55;margin:10px 0 0;color:#5c4f47">Thanks for booking a trial session of the Mandarin Zest Club. Here\'s everything you need.</p></td></tr>' +
    '<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#173f17;border-radius:14px"><tr><td style="padding:18px 20px;color:#ffffff">' +
    '<div style="font-size:11px;font-weight:bold;letter-spacing:1.5px;color:#b9dcae">YOUR TRIAL SESSION</div>' +
    '<div style="font-size:20px;font-weight:bold;margin:6px 0 10px">' + title + '</div>' + when +
    (meet ? '<div style="margin-top:16px"><a href="' + meet + '" style="background:#f37a48;color:#2a2420;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:999px;display:inline-block">Join on Google Meet</a></div>'
          : '<div style="margin-top:12px;font-size:14px">Your Google Meet link will be sent before the session.</div>') +
    '</td></tr></table></td></tr>' +
    '<tr><td style="padding:20px 28px 0"><div style="font-size:16px;font-weight:bold;margin-bottom:8px">Before you join</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14.5px;line-height:1.5;color:#2a2420">' +
    tip('📅', 'You are on the guest list, so the session also shows in your Google Calendar if you use one.') +
    tip('⏰', 'Join 2–3 minutes early, with your camera and microphone on.') +
    tip('💬', 'A host guides the conversation, so you don\'t need to prepare anything.') +
    tip('🌱', 'Everyone is there to practise. Mistakes are welcome!') + '</table></td></tr>' +
    '<tr><td style="padding:20px 28px 0"><img src="' + IMG + 'sessions/s02.jpg" width="504" alt="A Mandarin Zest Club session on Google Meet" style="display:block;width:100%;height:auto;border-radius:12px"></td></tr>' +
    '<tr><td style="padding:18px 28px 24px"><p style="font-size:14.5px;line-height:1.55;margin:0">See you soon! 加油！<br><b>The Mandarin Zest team</b></p></td></tr>');
  mzSend({ to: email, subject: 'You\'re booked: ' + (ev.summary || 'Mandarin Zest Club trial') + ', ' + (tz ? Utilities.formatDate(start, tz, "EEE d MMM, HH:mm") + ' (' + cityOf(tz) + ' time)' : fmt(start, 'UTC') + ' UTC'),
    htmlBody: html, name: 'Mandarin Zest Club', key: key, kind: 'trial_confirmation' });
}

/* ---------- thank-you + Club invitation, about an hour after the session ---------- */
function sendThankYous() {
  var sh = tab(), rows = sh.getDataRange().getValues(), now = Date.now();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[7]).indexOf('invited') !== 0 || r[9] || !(r[1] instanceof Date)) continue;
    var due = r[1].getTime() + (45 + THANKS_AFTER_MIN) * 60000;
    if (now < due) continue;
    if (now - due > 24 * 3600 * 1000) { sh.getRange(i + 1, 10).setValue('skipped (too old)'); continue; }   // never email old trials
    try { sendThankYou(String(r[3]), String(r[4]), String(r[2]), String(r[5])); sh.getRange(i + 1, 10).setValue(new Date()); }
    catch (e) { console.warn('Thank-you to ' + r[3] + ' failed: ' + e.message); }
  }
}
function sendThankYou(email, name, title, key) {
  var first = esc(String(name || '').split(' ')[0]);
  var tick = function (b, t) { return '<tr><td valign="top" style="padding:4px 10px 4px 0;color:#1b6f1b;font-weight:bold">✓</td><td style="padding:4px 0"><b>' + b + '</b>' + t + '</td></tr>'; };
  var join = CLUB_MONTHLY + '?prefilled_email=' + encodeURIComponent(email);
  var html = frame(
    '<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td valign="middle"><div style="font-size:26px;font-weight:bold;line-height:1.2">谢谢' + (first ? ', ' + first : '') + '!</div><div style="font-size:14px;color:#1b6f1b;font-weight:bold;margin-top:2px">xièxie · thank you</div></td>' +
    '<td width="96" align="right"><img src="' + IMG + 'promo/mascot-laptop.png" width="86" alt="" style="display:block;width:86px;height:auto"></td></tr></table>' +
    '<p style="font-size:15px;line-height:1.55;margin:12px 0 0">Thanks for joining ' + (title ? '<b>' + esc(title) + '</b>' : 'our session') + ' today. We hope you enjoyed speaking Chinese with the group!</p>' +
    '<p style="font-size:15px;line-height:1.55;margin:10px 0 0">If you\'d like to keep going, the Mandarin Zest Club is how our members practise every week.</p></td></tr>' +
    '<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e6f1e1;border-radius:14px"><tr><td style="padding:18px 20px">' +
    '<div style="font-size:11px;font-weight:bold;letter-spacing:1.5px;color:#1b6f1b">WITH THE CLUB YOU GET</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14.5px;line-height:1.5;margin-top:8px">' +
    tick('Unlimited live sessions', ': 30+ a month on Google Meet, small groups by level') +
    tick('Notes after every session', ', ready to turn into flashcards') +
    tick('The Mandarin Zest app', ': flashcards, every HSK word, graded readers, character writing') +
    tick('The members\' community', ' and member-only prices on bootcamps and materials') + '</table>' +
    '<div style="font-size:15px;margin-top:12px"><b style="font-size:20px">US$39</b>/month <span style="color:#5c4f47">· or US$390/year · cancel anytime</span></div>' +
    '<div style="margin-top:14px"><a href="' + join + '" style="background:#f37a48;color:#2a2420;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 24px;border-radius:999px;display:inline-block">Join the Club</a></div>' +
    '</td></tr></table></td></tr>' +
    '<tr><td style="padding:18px 28px 0"><p style="font-size:14.5px;line-height:1.55;margin:0;color:#5c4f47">Not ready for weekly sessions yet? <a href="' + APP_URL + '" style="color:#a8431a;font-weight:bold">Try the app free for 7 days</a>, no card needed.</p></td></tr>' +
    '<tr><td style="padding:16px 28px 24px"><p style="font-size:14.5px;line-height:1.55;margin:0">And if you have a minute, just reply and tell us how it went. We read every message.</p>' +
    '<p style="font-size:14.5px;line-height:1.55;margin:12px 0 0">加油！<br><b>The Mandarin Zest team</b></p></td></tr>');
  mzSend({ to: email, subject: '谢谢 for joining us today' + (first ? ', ' + String(name).split(' ')[0] : '') + '!', htmlBody: html, name: 'Mandarin Zest Club', key: key ? key + '-thanks' : null, kind: 'trial_thanks' });
}
function notify(subject, body) {   // alerts to you (through Resend when RESEND_KEY is set, else Gmail)
  var to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
  try {
    if (PropertiesService.getScriptProperties().getProperty('RESEND_KEY')) {
      mzSend({ to: to, subject: '[Mandarin Zest] ' + subject, htmlBody: '<pre style="font-family:Arial,sans-serif;white-space:pre-wrap">' + String(body).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>',
        from: 'Mandarin Zest alerts <club@mandarinzest.com>', kind: 'trial_alert' });
      return;
    }
  } catch (e) { console.warn('Resend alert failed, using Gmail: ' + e.message); }
  MailApp.sendEmail(to, '[Mandarin Zest] ' + subject, body);
}
var LAST_STRIPE_ERROR = '';
function stripe(path) {
  var key = String(PropertiesService.getScriptProperties().getProperty('STRIPE_KEY') || '').trim();
  if (!key) { LAST_STRIPE_ERROR = 'STRIPE_KEY is missing in Script properties'; console.warn(LAST_STRIPE_ERROR); return null; }
  var res = UrlFetchApp.fetch('https://api.stripe.com/v1/' + path, { headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) { LAST_STRIPE_ERROR = res.getResponseCode() + ' ' + res.getContentText().slice(0, 300); console.warn('Stripe ' + LAST_STRIPE_ERROR); return null; }
  return JSON.parse(res.getContentText());
}
// Emails you about a problem, at most once every 6 hours (the timer runs every 5 minutes).
function problem(msg) {
  console.warn(msg);
  var p = PropertiesService.getScriptProperties(), last = Number(p.getProperty('LAST_PROBLEM') || 0);
  if (Date.now() - last < 6 * 3600 * 1000) return;
  p.setProperty('LAST_PROBLEM', String(Date.now()));
  notify('Trial bookings script has a problem', msg + '\n\nOpen the script and run "diagnose" to see more.');
}

/* ---------- run from the editor if bookings don't come through: it only reads, changes nothing ---------- */
function diagnose() {
  var p = PropertiesService.getScriptProperties();
  ['STRIPE_KEY', 'TRIAL_LINK_ID', 'CALENDAR_ID', 'NOTIFY_EMAIL', 'REFUND_REPEATS'].forEach(function (k) {
    var v = String(p.getProperty(k) || '');
    console.log(k + ': ' + (!v ? 'MISSING' : k === 'STRIPE_KEY' ? v.slice(0, 8) + '… (' + v.length + ' characters' + (v.trim() !== v ? ', has spaces around it!' : '') + ')' : '"' + v + '"'));
  });
  var since = Number(p.getProperty('SINCE') || 0);
  console.log('Handles bookings made after: ' + (since ? new Date(since * 1000).toISOString() + ' UTC' : 'not set (run setup)'));
  var trig = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'processBookings'; });
  console.log('5-minute timer: ' + (trig.length ? 'on' : 'OFF (run setup)'));
  var link = String(p.getProperty('TRIAL_LINK_ID') || '').trim();
  if (link && link.indexOf('plink_') !== 0) console.log('TRIAL_LINK_ID should start with plink_ (not the buy.stripe.com address)');
  var all = stripe('checkout/sessions?limit=5');
  console.log('Stripe key: ' + (all ? 'works' : 'ERROR ' + LAST_STRIPE_ERROR));
  if (all) (all.data || []).forEach(function (cs) {
    console.log('  latest checkout ' + new Date(cs.created * 1000).toISOString() + ' | ' + cs.payment_status + ' | link ' + cs.payment_link + ' | ref ' + cs.client_reference_id + ' | ' + ((cs.customer_details && cs.customer_details.email) || ''));
  });
  if (link) {
    var mine = stripe('checkout/sessions?limit=5&payment_link=' + encodeURIComponent(link));
    console.log('Checkouts on the trial link: ' + (mine ? mine.data.length + ' found' : 'ERROR ' + LAST_STRIPE_ERROR));
    if (mine) mine.data.forEach(function (cs) {
      var start = parseRef(String(cs.client_reference_id || ''));
      var ev = null, err = '';
      if (start) { try { ev = findEvent(start); } catch (e) { err = e.message; } }
      console.log('  ' + new Date(cs.created * 1000).toISOString() + ' | ' + cs.payment_status + ' | ref ' + cs.client_reference_id +
        (since && cs.created < since ? ' | BEFORE setup, ignored' : '') +
        ' | session: ' + (!start ? 'no session in reference' : err ? 'CALENDAR ERROR ' + err : ev ? '"' + ev.summary + '"' : 'NOT FOUND in calendar'));
    });
  }
  try { Calendar.Events.list(calId(), { maxResults: 1 }); console.log('Calendar: works'); }
  catch (e) { console.log('Calendar: ERROR ' + e.message); }
}

/* ---------- sender ----------
 * With Resend (5 Dec 2026): put your Resend API key in Project Settings → Script properties as RESEND_KEY
 * (you add it yourself; it never goes in this file). Booking emails then go out through Resend as RESEND_FROM,
 * replies go to FROM, and every email shows in the Resend dashboard (delivered, bounced, opened).
 * Without the key: Gmail, as before. */
var FROM = 'mandarinzest@polylocal.eu';                       // Gmail sender when Resend isn't set up
var REPLY_TO = 'contact@mandarinzest.com';                     // where replies go
var RESEND_FROM = 'Mandarin Zest Club <club@mandarinzest.com>'; // sender through Resend
function mzSend(o) {
  var text = String(o.htmlBody || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div)>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  var key = PropertiesService.getScriptProperties().getProperty('RESEND_KEY');
  if (key) {
    var body = { from: o.from || RESEND_FROM, to: [o.to], reply_to: REPLY_TO, subject: o.subject, html: o.htmlBody, text: text, tags: [{ name: 'kind', value: o.kind || 'trial_booking' }] };
    var res = UrlFetchApp.fetch('https://api.resend.com/emails', { method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + key, 'Idempotency-Key': (o.key || Utilities.getUuid()) + '-' + o.to }, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (res.getResponseCode() >= 300) throw new Error('Resend ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
    return;
  }
  var opts = { htmlBody: o.htmlBody, name: o.name || 'Mandarin Zest', replyTo: REPLY_TO };
  if (o.attachments) opts.attachments = o.attachments;
  // Only use the alias when this Google account has it under Gmail → Settings → Accounts → "Send mail as";
  // otherwise the email still goes out (from the account itself) instead of failing.
  try { if (GmailApp.getAliases().indexOf(FROM) >= 0) opts.from = FROM; } catch (e) {}
  GmailApp.sendEmail(o.to, o.subject, text, opts);
}

/* ---------- run from the editor after adding RESEND_KEY: sends a sample confirmation to you ---------- */
function sendTestToMe() {
  var me = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || Session.getEffectiveUser().getEmail();
  var start = new Date(Date.now() + 2 * 86400e3); start.setUTCMinutes(0, 0, 0);
  var ev = { summary: 'TEST · Taiwanese Mandarin Conversation', hangoutLink: 'https://meet.google.com/' };
  sendConfirmation(me, 'Antoine Test', ev, start, null, Session.getScriptTimeZone());
  sendThankYou(me, 'Antoine Test', ev.summary, null);
  console.log('2 test emails (booking confirmation + thank-you) sent to ' + me + (PropertiesService.getScriptProperties().getProperty('RESEND_KEY') ? ' through Resend.' : ' through Gmail (no RESEND_KEY).'));
}
