/**
 * Mandarin Zest - Partner Program (Club and Self-Study plans; terms of 9 Dec 2026)
 * Google Apps Script bound to the "MZ Club Partners" Google Sheet.
 *
 * What it does
 *  - Reads Club and Self-Study sign-ups from Stripe that used a partner promotion code (20% off for the member)
 *  - Logs referred members and their commissions (see COMMISSION below), plus refunds
 *  - Awards the 5-Club-members bonus (repeatable) and tracks the partner's free Club access
 *  - Sends each partner's board to the Club app (Partner section), when APP_SYNC_SECRET is set
 *  - Keeps a Balances tab (what you owe) and a Monthly tab (Club cost for the freelancer split)
 *  - Answers the partner dashboard on GitHub Pages (login: email + discount code)
 *
 * Source of truth: partners/apps-script/Code.gs in the GitHub repo.
 * Setup: see the "Club Partner Program: Setup Guide" doc.
 */

// ----- Settings -----
const CONFIG = {
  // Program start: payments before this date are ignored.
  PROGRAM_START: '2026-12-01',

  // Stripe Payment Links (current prices) used to build each partner's ready-made links (?prefilled_promo_code=CODE).
  LINKS: {
    club_monthly: 'https://buy.stripe.com/5kQ8wPcgNf1H1ji19H6oo0A',  // Club US$39/month
    club_yearly: 'https://buy.stripe.com/eVqcN5gx37zf2nmbOl6oo0B',   // Club US$390/year
    self_monthly: 'https://buy.stripe.com/9B628r94B9Hn4vu9Gd6oo0z',  // Self-Study US$10/month
    self_yearly: 'https://buy.stripe.com/eVq28ra8Ff1Hd20f0x6oo0y',   // Self-Study US$99/year
  },
  APP_URL: 'https://app.mandarinzest.com',

  // What the partner earns per referred member, payment by payment (USD). Terms of 9 Dec 2026:
  // Club monthly 5 + 10 + 15 for the first 3 paid months, Club yearly 50; Self-Study monthly 2 a month for 3 months,
  // Self-Study yearly 10. Members get 20% off (the promotion code itself, set up in Stripe).
  COMMISSION: { club_monthly: [5, 10, 15], club_yearly: [50], self_monthly: [2, 2, 2], self_yearly: [10] },
  HOLD_DAYS: 14,           // commission becomes payable after this many days (refund window)
  PAYOUT_MIN: 50,          // USD
  BONUS_AMOUNT: 25,        // USD, every time a partner brings 5 Club members within 3 months (repeatable)
  BONUS_MEMBERS: 5,        // Club members (monthly or yearly) needed for one bonus
  WINDOW_DAYS: 91,         // "3 months": the bonus window and the free-access window
  KEEP_CLUB: 1,            // free Club access continues while the partner brought, in the last 3 months,
  KEEP_SELF: 3,            //   at least 1 Club member OR 3 Self-Study members (yearly ones count too)

  // The Club app (Partner section). The secret lives in Script properties as APP_SYNC_SECRET.
  APP_SYNC_URL: 'https://eypehvhcqzhwssydvrhn.supabase.co/functions/v1/partner-sync',
  CONTACT_EMAIL: 'contact@mandarinzest.com', // where partners request payouts

  STRIPE_VERSION: '2024-06-20', // pinned so field names stay stable
};

// Sheet tabs and their columns (setupSheets() creates them).
const TABS = {
  // No payment details are stored: partners email a payout request with their method.
  Partners: ['Name', 'Email', 'Code', 'Start date', 'Status', 'Free access', 'Notes'],
  Referrals: ['Session ID', 'Date', 'Partner', 'Member', 'Subscription ID', 'Status', 'Plan'],
  Commissions: ['Payment ID', 'Referral', 'Date', 'Partner', 'Member', 'Type', 'Month #',
                'Price before discount', 'Paid', 'Commission', 'Charge ID', 'Status'],
  Payouts: ['Date', 'Partner', 'Amount', 'Method', 'Reference'],
  Balances: ['Partner', 'Name', 'Earned', 'Pending', 'Payable', 'Paid out', 'Balance', 'Can request payout'],
  Monthly: ['Month', 'Member commissions', 'Bonuses', 'Total partner cost'],
};

// ----- Menu & triggers -----
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Partners')
    .addItem('Sync now', 'syncAll')
    .addItem('Create tabs (first time)', 'setupSheets')
    .addItem('Start automatic sync (every 15 min)', 'installTrigger')
    .addToUi();
}

function setupSheets() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  const status = SpreadsheetApp.newDataValidation().requireValueInList(['Active', 'Ended'], true).build();
  ss.getSheetByName('Partners').getRange('E2:E').setDataValidation(status);
  const method = SpreadsheetApp.newDataValidation()
    .requireValueInList(['PayPal', 'Bank transfer', 'Invoice', 'Other'], true).build();
  ss.getSheetByName('Payouts').getRange('D2:D').setDataValidation(method);
  const blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
}

function installTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'syncAll')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncAll').timeBased().everyMinutes(15).create();
}

// ----- Main sync -----
function syncAll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    ensureColumns_();
    const partners = readTable_('Partners').filter(p => p.Code);
    importSessions_(buildPromoMap_(partners));
    importPayments_(partners);
    updateCommissionStatuses_();
    updateReferralStatuses_();
    awardBonuses_(partners);
    updateFreeAccess_(partners);
    writeBalances_(partners);
    writeMonthly_();
    pushToApp_(readTable_('Partners').filter(p => p.Code));
  } finally {
    lock.releaseLock();
  }
}

// Older sheets: add any column this version needs (e.g. Referrals → Plan) at the end of its tab.
function ensureColumns_() {
  Object.keys(TABS).forEach(name => {
    const sh = SpreadsheetApp.getActive().getSheetByName(name);
    if (!sh || sh.getLastRow() === 0) return;
    const have = headers_(name);
    TABS[name].filter(h => have.indexOf(h) < 0).forEach(h => {
      sh.getRange(1, sh.getLastColumn() + 1).setValue(h).setFontWeight('bold');
    });
  });
}

const PLAN_NAMES = { club_monthly: 'Club monthly', club_yearly: 'Club yearly', self_monthly: 'Self-Study monthly', self_yearly: 'Self-Study yearly' };
const planOf_ = r => (PLAN_NAMES[r.Plan] ? r.Plan : 'club_monthly'); // referrals from before 9 Dec 2026 were all Club monthly
const isClub_ = r => planOf_(r).indexOf('club') === 0;

// Which plan a subscription is on: Self-Study if its product's name says so, yearly if it renews every year.
function planOfSubscription_(subId) {
  const sub = stripe_('subscriptions/' + subId, enc_('expand[]') + '=' + enc_('items.data.price.product'));
  const price = sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].price;
  const name = String(price && price.product && price.product.name || '');
  const yearly = price && price.recurring && price.recurring.interval === 'year';
  return (/self/i.test(name) ? 'self_' : 'club_') + (yearly ? 'yearly' : 'monthly');
}

// Map Stripe promotion-code ids to active partners, using the codes in the Partners tab.
function buildPromoMap_(partners) {
  const byCode = {};
  partners.filter(p => p.Status !== 'Ended').forEach(p => { byCode[up_(p.Code)] = up_(p.Code); });
  const map = {};
  stripeList_('promotion_codes', 'limit=100').forEach(pc => {
    if (byCode[up_(pc.code)]) map[pc.id] = byCode[up_(pc.code)];
  });
  return map;
}

// New completed Checkout Sessions (Club or Self-Study, monthly or yearly) that used a partner code -> Referrals.
function importSessions_(promoMap) {
  const props = PropertiesService.getScriptProperties();
  const start = Math.floor(new Date(CONFIG.PROGRAM_START + 'T00:00:00Z').getTime() / 1000);
  const last = Number(props.getProperty('LAST_SESSION_CREATED') || 0);
  const since = Math.max(start, last - 3600);
  const referrals = readTable_('Referrals');
  const known = new Set(referrals.map(r => r['Session ID']));

  const sessions = stripeList_('checkout/sessions',
    'limit=100&status=complete&' + enc_('created[gte]') + '=' + since +
    '&' + enc_('expand[]') + '=' + enc_('data.total_details.breakdown'));

  let maxCreated = last;
  sessions.sort((a, b) => a.created - b.created).forEach(s => {
    maxCreated = Math.max(maxCreated, s.created);
    if (known.has(s.id) || s.mode !== 'subscription' || !s.subscription) return;
    const discounts = (s.total_details && s.total_details.breakdown &&
                       s.total_details.breakdown.discounts) || [];
    let partner = null;
    discounts.forEach(d => {
      const pc = d.discount && d.discount.promotion_code;
      const id = pc && typeof pc === 'object' ? pc.id : pc;
      if (id && promoMap[id]) partner = promoMap[id];
    });
    if (!partner) return;

    const ref = {
      'Session ID': s.id, 'Date': new Date(s.created * 1000), 'Partner': partner,
      'Member': 'Member ' + (referrals.filter(r => r.Partner === partner).length + 1),
      'Subscription ID': s.subscription, 'Status': 'Active', 'Plan': planOfSubscription_(s.subscription),
    };
    appendRow_('Referrals', ref);
    referrals.push(ref);
    known.add(s.id);
  });
  props.setProperty('LAST_SESSION_CREATED', String(maxCreated));
}

// The paid invoices that earn commission (COMMISSION[plan]: 3 for monthly plans, 1 for yearly) -> Commissions.
function importPayments_(partners) {
  const comms = readTable_('Commissions');
  const recorded = new Set(comms.map(c => c['Payment ID']));
  // Remaining months stop earning once a partnership is set to Ended.
  const ended = new Set(partners.filter(p => p.Status === 'Ended').map(p => up_(p.Code)));
  readTable_('Referrals').forEach(r => {
    if (ended.has(r.Partner) || r.Status === 'Cancelled') return;
    const plan = planOf_(r), sched = CONFIG.COMMISSION[plan];
    const count = comms.filter(c => c.Referral === r['Session ID'] && c.Type !== 'Bonus').length;
    if (count >= sched.length) return;

    stripeList_('invoices', 'limit=100&status=paid&subscription=' + r['Subscription ID'])
      .filter(inv => inv.amount_paid > 0)
      .sort((a, b) => a.created - b.created)
      .slice(0, sched.length)
      .forEach((inv, i) => {
        if (recorded.has(inv.id)) return;
        const paidAt = (inv.status_transitions && inv.status_transitions.paid_at) || inv.created;
        const subtotal = inv.subtotal / 100;
        const row = {
          'Payment ID': inv.id, 'Referral': r['Session ID'], 'Date': new Date(paidAt * 1000),
          'Partner': r.Partner, 'Member': r.Member, 'Type': PLAN_NAMES[plan], 'Month #': sched.length > 1 ? i + 1 : '',
          'Price before discount': subtotal, 'Paid': inv.amount_paid / 100,
          'Commission': sched[i], 'Charge ID': inv.charge || '',
          'Status': 'Pending',
        };
        appendRow_('Commissions', row);
        comms.push(row);
        recorded.add(inv.id);
      });
  });
}

// Pending -> Payable after the hold period, or Refunded if Stripe shows a refund.
function updateCommissionStatuses_() {
  const now = Date.now();
  readTable_('Commissions').forEach(c => {
    if (c.Status !== 'Pending') return;
    if (c['Charge ID']) {
      const ch = stripe_('charges/' + c['Charge ID']);
      if (ch.refunded || ch.amount_refunded > 0) {
        setCell_('Commissions', c._row, 'Status', 'Refunded');
        return;
      }
    }
    if ((now - new Date(c.Date).getTime()) / 86400000 >= CONFIG.HOLD_DAYS) {
      setCell_('Commissions', c._row, 'Status', 'Payable');
    }
  });
}

// Active / Cancelled per referred member.
function updateReferralStatuses_() {
  const comms = readTable_('Commissions');
  readTable_('Referrals').forEach(r => {
    if (r.Status === 'Cancelled') return;
    const first = comms.filter(c => c.Referral === r['Session ID'] && c.Type !== 'Bonus')
      .sort((a, b) => new Date(a.Date) - new Date(b.Date))[0];
    const refunded = !!first && first.Status === 'Refunded';
    let status = 'Active';
    if (refunded) {
      status = 'Cancelled';
    } else {
      const sub = stripe_('subscriptions/' + r['Subscription ID']);
      if (!['active', 'trialing', 'past_due'].includes(sub.status)) status = 'Cancelled';
    }
    if (status !== r.Status) setCell_('Referrals', r._row, 'Status', status);
  });
}

const DAY_ = 86400000;

// Bonus groups (repeatable): going through a partner's Club members in order of joining, every 5 who joined within
// 3 months of each other make one US$25 bonus; the next bonus starts counting after them.
function bonusGroups_(key, refs) {
  const club = refs.filter(r => r.Partner === key && isClub_(r) && r.Status !== 'Cancelled')
    .sort((a, b) => new Date(a.Date) - new Date(b.Date));
  const groups = []; let i = 0;
  while (i + CONFIG.BONUS_MEMBERS - 1 < club.length) {
    const last = club[i + CONFIG.BONUS_MEMBERS - 1];
    if (new Date(last.Date) - new Date(club[i].Date) <= CONFIG.WINDOW_DAYS * DAY_) { groups.push(last); i += CONFIG.BONUS_MEMBERS; }
    else i++;
  }
  // progress towards the next one: Club members after the last group, still inside a 3-month window from now
  const after = club.slice(i).filter(r => Date.now() - new Date(r.Date).getTime() <= CONFIG.WINDOW_DAYS * DAY_);
  return { groups, progress: after.length };
}

function awardBonuses_(partners) {
  const refs = readTable_('Referrals');
  const comms = readTable_('Commissions');
  const have = new Set(comms.filter(c => c.Type === 'Bonus').map(c => c['Payment ID']));
  const now = new Date();
  partners.forEach(p => {
    if (p.Status === 'Ended') return;
    const key = up_(p.Code);
    bonusGroups_(key, refs).groups.forEach(last => {
      const id = 'BONUS-' + key + '-' + last['Session ID'];
      if (have.has(id)) return;
      appendRow_('Commissions', { 'Payment ID': id, 'Date': now, 'Partner': key, 'Type': 'Bonus',
        'Commission': CONFIG.BONUS_AMOUNT, 'Status': 'Payable' });
      have.add(id);
    });
  });
}

// Free Club access (rolling): free for the first 3 months; after that, it continues as long as the partner brought,
// in the last 3 months, at least 1 Club member or 3 Self-Study members (monthly or yearly).
function freeAccess_(p, refs, now) {
  const key = up_(p.Code), win = CONFIG.WINDOW_DAYS * DAY_;
  const mine = refs.filter(r => r.Partner === key && r.Status !== 'Refunded');
  const club = mine.filter(isClub_).map(r => new Date(r.Date)).sort((a, b) => b - a);
  const self = mine.filter(r => !isClub_(r)).map(r => new Date(r.Date)).sort((a, b) => b - a);
  const ends = [new Date(new Date(p['Start date']).getTime() + win)];
  if (club.length >= CONFIG.KEEP_CLUB) ends.push(new Date(club[CONFIG.KEEP_CLUB - 1].getTime() + win));
  if (self.length >= CONFIG.KEEP_SELF) ends.push(new Date(self[CONFIG.KEEP_SELF - 1].getTime() + win));
  const until = new Date(Math.max.apply(null, ends.map(d => d.getTime())));
  const recent = list => list.filter(d => now - d <= win).length;
  return { active: until > now, until, endedOn: until, clubRecent: recent(club), selfRecent: recent(self) };
}

// "Free access" column in Partners, so you know whom to keep in or remove from the Club.
function updateFreeAccess_(partners) {
  const refs = readTable_('Referrals');
  const now = new Date();
  partners.forEach(p => {
    if (!(p['Start date'] instanceof Date)) return;
    let text;
    if (p.Status === 'Ended') text = 'Ended (partnership ended)';
    else {
      const f = freeAccess_(p, refs, now);
      text = f.active
        ? 'Free until ' + fmtDate_(f.until) + ' (unless 1 more Club member or 3 Self-Study members join by then)'
        : 'Ended ' + fmtDate_(f.endedOn) + ': remove from Club';
    }
    if (p['Free access'] !== text) setCell_('Partners', p._row, 'Free access', text);
  });
}

function partnerTotals_(key, comms, payouts) {
  const mine = comms.filter(c => c.Partner === key);
  const sum = list => round2_(list.reduce((a, c) => a + Number(c.Commission || 0), 0));
  const payable = sum(mine.filter(c => c.Status === 'Payable'));
  const paid = round2_(payouts.filter(x => up_(x.Partner) === key)
    .reduce((a, x) => a + Number(x.Amount || 0), 0));
  return {
    earned: sum(mine.filter(c => c.Status !== 'Refunded')),
    pending: sum(mine.filter(c => c.Status === 'Pending')),
    payable, paid, balance: round2_(payable - paid),
  };
}

function writeBalances_(partners) {
  const comms = readTable_('Commissions');
  const payouts = readTable_('Payouts');
  replaceBody_('Balances', partners.map(p => {
    const t = partnerTotals_(up_(p.Code), comms, payouts);
    return [up_(p.Code), p.Name, t.earned, t.pending, t.payable, t.paid, t.balance,
            t.balance >= CONFIG.PAYOUT_MIN ? 'Yes' : 'No'];
  }));
}

function writeMonthly_() {
  const months = {};
  readTable_('Commissions').forEach(c => {
    if (c.Status === 'Refunded') return;
    const m = Utilities.formatDate(new Date(c.Date), tz_(), 'yyyy-MM');
    months[m] = months[m] || { members: 0, bonus: 0 };
    months[m][c.Type === 'Bonus' ? 'bonus' : 'members'] += Number(c.Commission || 0);
  });
  replaceBody_('Monthly', Object.keys(months).sort().reverse().map(m =>
    [m, round2_(months[m].members), round2_(months[m].bonus),
     round2_(months[m].members + months[m].bonus)]));
}

// ----- Partner dashboard API -----
// The dashboard page lives on GitHub Pages and calls this web app.
// It POSTs {"email": "...", "code": "..."} as plain text (no CORS preflight) and gets JSON back.
function doPost(e) {
  let out;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = { ok: true, data: getDashboard(body.email, body.code) };
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, service: 'Mandarin Zest partner dashboard API' }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Called from the dashboard page. Login = partner email + their discount code.
function getDashboard(email, code) {
  email = String(email || '').trim().toLowerCase();
  code = up_(code);
  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + Utilities.base64EncodeWebSafe(email).slice(0, 200);
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 8) throw new Error('Too many attempts. Please try again in 15 minutes.');

  const p = readTable_('Partners').find(x =>
    String(x.Email || '').trim().toLowerCase() === email && up_(x.Code) === code);
  if (!email || !code || !p) {
    cache.put(failKey, String(fails + 1), 900);
    throw new Error("We couldn't find a partner with that email and code.");
  }
  return buildBoard_(p, readTable_('Referrals'), readTable_('Commissions'), readTable_('Payouts'), new Date());
}

// One partner's numbers (the web dashboard and the Club app show the same). No member names or emails.
function buildBoard_(p, allRefs, comms, payouts, now) {
  const key = up_(p.Code);
  const refs = allRefs.filter(r => r.Partner === key);
  const b = bonusGroups_(key, allRefs);
  const link = plan => CONFIG.LINKS[plan] + '?prefilled_promo_code=' + encodeURIComponent(key);
  return {
    name: String(p.Name || ''),
    code: key,
    link: link('club_monthly'),
    links: { club_monthly: link('club_monthly'), club_yearly: link('club_yearly'), self_monthly: link('self_monthly'), self_yearly: link('self_yearly'), app: CONFIG.APP_URL },
    terms: { commission: CONFIG.COMMISSION, bonus: CONFIG.BONUS_AMOUNT, bonusMembers: CONFIG.BONUS_MEMBERS, keepClub: CONFIG.KEEP_CLUB, keepSelf: CONFIG.KEEP_SELF, discount: 20 },
    access: (p['Start date'] instanceof Date && p.Status !== 'Ended') ? (function () {
      const f = freeAccess_(p, allRefs, now);
      return f.active
        ? { active: true, until: fmtDate_(f.until), clubRecent: f.clubRecent, selfRecent: f.selfRecent }
        : { active: false, endedOn: fmtDate_(f.endedOn), clubRecent: f.clubRecent, selfRecent: f.selfRecent };
    })() : null,
    contactEmail: CONFIG.CONTACT_EMAIL,
    totals: partnerTotals_(key, comms, payouts),
    payoutMin: CONFIG.PAYOUT_MIN,
    activeMembers: refs.filter(r => r.Status === 'Active').length,
    activeClub: refs.filter(r => r.Status === 'Active' && isClub_(r)).length,
    activeSelf: refs.filter(r => r.Status === 'Active' && !isClub_(r)).length,
    totalMembers: refs.length,
    bonus: { awarded: b.groups.length, progress: b.progress, needed: CONFIG.BONUS_MEMBERS, amount: CONFIG.BONUS_AMOUNT },
    members: refs.slice().reverse().map(r => {
      const plan = planOf_(r), n = CONFIG.COMMISSION[plan].length;
      const done = comms.filter(c => c.Referral === r['Session ID'] && c.Type !== 'Bonus' && c.Status !== 'Refunded');
      return { member: String(r.Member), date: fmtDate_(r.Date), status: String(r.Status), plan: PLAN_NAMES[plan], club: isClub_(r),
               months: n > 1 ? done.length + ' of ' + n : (done.length ? 'paid' : 'waiting'),
               earned: round2_(done.reduce((a, c) => a + Number(c.Commission || 0), 0)),
               max: CONFIG.COMMISSION[plan].reduce((a, x) => a + x, 0) };
    }),
    commissions: comms.filter(c => c.Partner === key).reverse().map(c => ({
      date: fmtDate_(c.Date), member: String(c.Member || ''), type: String(c.Type),
      month: c['Month #'] ? String(c['Month #']) : '', amount: Number(c.Commission || 0),
      status: String(c.Status),
    })),
    payouts: payouts.filter(x => up_(x.Partner) === key).reverse().map(x => ({
      date: fmtDate_(x.Date), amount: Number(x.Amount || 0), method: String(x.Method || ''),
    })),
    updated: Utilities.formatDate(now, tz_(), 'd MMM yyyy, HH:mm'),
  };
}

// Every sync: send each active partner's board to the Club app, which shows it in their Partner section
// (matched on the partner's email = the email they log in to the app with). Needs APP_SYNC_SECRET in Script properties.
function pushToApp_(partners) {
  const secret = PropertiesService.getScriptProperties().getProperty('APP_SYNC_SECRET');
  if (!secret) return;
  const refs = readTable_('Referrals'), comms = readTable_('Commissions'), payouts = readTable_('Payouts'), now = new Date();
  const boards = partners.filter(p => p.Email && p.Status !== 'Ended').map(p => ({
    email: String(p.Email).trim().toLowerCase(), data: buildBoard_(p, refs, comms, payouts, now) }));
  const res = UrlFetchApp.fetch(CONFIG.APP_SYNC_URL, { method: 'post', contentType: 'application/json',
    headers: { 'x-partner-secret': secret }, payload: JSON.stringify({ boards }), muteHttpExceptions: true });
  if (res.getResponseCode() >= 300) console.error('Club app sync failed: ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
}

// ----- Stripe helpers -----
function stripe_(path, params) {
  const key = PropertiesService.getScriptProperties().getProperty('STRIPE_KEY');
  if (!key) throw new Error('Add STRIPE_KEY in Project Settings -> Script properties.');
  const res = UrlFetchApp.fetch('https://api.stripe.com/v1/' + path + (params ? '?' + params : ''), {
    headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': CONFIG.STRIPE_VERSION },
    muteHttpExceptions: true,
  });
  const body = JSON.parse(res.getContentText());
  if (res.getResponseCode() >= 300) {
    throw new Error('Stripe ' + res.getResponseCode() + ': ' + (body.error && body.error.message));
  }
  return body;
}

function stripeList_(path, params) {
  let all = [];
  let after = null;
  do {
    const page = stripe_(path, params + (after ? '&starting_after=' + after : ''));
    all = all.concat(page.data);
    after = page.has_more && page.data.length ? page.data[page.data.length - 1].id : null;
  } while (after);
  return all;
}

// ----- Sheet helpers -----
function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Missing tab "' + name + '". Run Partners -> Create tabs.');
  return sh;
}

function headers_(name) {
  const sh = sheet_(name);
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
}

function readTable_(name) {
  const values = sheet_(name).getDataRange().getValues();
  const headers = values.shift() || [];
  const rows = [];
  values.forEach((r, i) => {
    if (r.join('') === '') return;
    const o = { _row: i + 2 };
    headers.forEach((h, j) => { o[h] = r[j]; });
    rows.push(o);
  });
  return rows;
}

function appendRow_(name, obj) {
  sheet_(name).appendRow(headers_(name).map(h => (obj[h] !== undefined ? obj[h] : '')));
}

function setCell_(name, row, header, value) {
  const col = headers_(name).indexOf(header) + 1;
  if (col > 0) sheet_(name).getRange(row, col).setValue(value);
}

function replaceBody_(name, rows) {
  const sh = sheet_(name);
  const width = TABS[name].length;
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, width).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, width).setValues(rows);
}

// ----- Small utilities -----
function up_(v) { return String(v || '').trim().toUpperCase(); }
function round2_(n) { return Math.round(Number(n) * 100) / 100; }
function enc_(s) { return encodeURIComponent(s); }
function tz_() { return Session.getScriptTimeZone() || 'Asia/Taipei'; }
function fmtDate_(d) { return d ? Utilities.formatDate(new Date(d), tz_(), 'd MMM yyyy') : ''; }
function addMonths_(d, n) { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; }
