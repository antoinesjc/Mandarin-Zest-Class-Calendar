/* Mandarin Zest · free PDFs by email (new website only, Dec 2026)
   Turned on by the new website only: its copies of the tools load this file with data-mode="email", and it embeds
   free-pdf.html with ?delivery=email. Anywhere else (the old site) this file does nothing and the PDFs download as before.
   When on:
   - a PDF form's sign-up still goes to the Google Sheet, marked "email-pdf | …" (so the sheet's old welcome email skips it),
     and the PDF is sent by email (Supabase pdf-send: the PDF attached + a short tour of the app);
   - the download buttons that appear afterwards become "Email me" buttons (the TOCFL tool unlocks every level);
   - a note under the form says where the email went. */
(function () {
  if (window.__mkPdfMail) return;
  var me = document.currentScript;
  var on = (me && me.getAttribute("data-mode") === "email") || /[?&]delivery=email\b/.test(location.search);
  if (!on) return;
  window.__mkPdfMail = 1;

  var API = "https://eypehvhcqzhwssydvrhn.supabase.co/functions/v1/pdf-send";
  var GHP = "https://antoinesjc.github.io/Mandarin-Zest-Class-Calendar/";
  var SHEET = /script\.google\.com\/macros\/s\/AKfycbwPWbx4/;
  var PDF_SOURCE = /^\s*(free-pdf|hsk-levels|hsk-vocab-pdfs|tocfl-levels)\b/i;
  var KEY = "mz-pdf-email";
  var email = null, inflight = Promise.resolve(null), sent = {}, lastAnchor = null, lastForm = null;
  try { email = sessionStorage.getItem(KEY) || null; } catch (e) {}
  var page = (function () { try { return document.referrer || location.href; } catch (e) { return location.href; } })();

  // links to our PDFs, wherever the copy of the tool points them (absolute, ../downloads/…, downloads/…)
  function fileOf(a) {
    var h = a.getAttribute && a.getAttribute("href") || "";
    if (!/\.(pdf|zip)(\?|#|$)/i.test(h) || !/downloads\//.test(h)) return null;
    return GHP + "downloads/" + a.href.split("downloads/").slice(1).join("downloads/").split(/[?#]/)[0];
  }

  // ---------- note under the form / button ----------
  var css = document.createElement("style");
  css.textContent = ".mkpm-note{margin:10px 0 0;padding:10px 14px;border-radius:14px;background:#e9f5e4;color:#1d5e2b;font:700 14.5px/1.45 'Nunito',Arial,sans-serif;max-width:520px}" +
    ".mkpm-note.err{background:#fde8e1;color:#a3360a}.mkpm-note small{display:block;font-weight:600;color:#4f6b55;margin-top:2px}";
  (document.head || document.documentElement).appendChild(css);
  function note(where, ok, msg) {
    if (!where || !where.parentNode) where = document.querySelector("form") || document.body.lastElementChild;
    if (!where) return;
    var n = where.__mkpmNote;
    if (!n || !n.isConnected) {
      n = document.createElement("p"); n.className = "mkpm-note"; n.setAttribute("role", "status"); where.__mkpmNote = n;
      // in place of the button (some boxes have a fixed height), or under the form
      if (where.tagName === "A") { where.insertAdjacentElement("beforebegin", n); where.style.display = "none"; }
      else where.insertAdjacentElement("afterend", n);
    }
    n.className = "mkpm-note" + (ok ? "" : " err");
    n.innerHTML = msg;
    try { parent.postMessage({ mz: "height", h: Math.ceil(document.documentElement.scrollHeight) }, "*"); } catch (e) {}
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function sentMsg() { return "✉ Sent to " + esc(email) + "!<small>Check your inbox in a minute (and your spam folder, just in case).</small>"; }

  // ---------- sending ----------
  function send(payload) {
    var p = fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: "We couldn't send the email right now. Please try again in a minute." }; })
      .then(function (r) { if (r && r.ok && r.sent) r.sent.forEach(function (f) { sent[f] = 1; }); return r; });
    inflight = p;
    return p;
  }
  function where() {
    // after a form: the first email button that the page now shows (its "done" state), else the form itself
    var a = [].slice.call(document.querySelectorAll("a[href]")).filter(function (x) { return fileOf(x) && x.offsetParent !== null; })[0];
    return a || (lastForm && lastForm.isConnected ? lastForm : null) || lastAnchor;
  }
  function done(r, at) {
    setTimeout(function () { note(at || where(), r && r.ok, r && r.ok ? sentMsg() : esc((r && r.error) || "Something went wrong. Please try again.")); relabel(); }, 60);
  }
  function deliver(file, a) {
    lastAnchor = a || lastAnchor;
    inflight.then(function () {
      if (sent[file]) { done({ ok: true }, a); return; }
      if (a) note(a, true, "Sending…");
      send({ email: email, file: file, page: page }).then(function (r) { done(r, a); });
    });
  }

  // the forms: same request to the Google Sheet as before, plus the email
  var f0 = window.fetch;
  window.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      if (SHEET.test(url) && init && typeof init.body === "string") {
        var d = JSON.parse(init.body);
        if (d && d.email && PDF_SOURCE.test(d.source || "")) {
          email = String(d.email).trim();
          try { sessionStorage.setItem(KEY, email); } catch (e) {}
          lastForm = document.activeElement && document.activeElement.closest ? document.activeElement.closest("form") : null;
          send({ email: email, source: d.source, page: page }).then(function (r) { done(r); });
          d.source = "email-pdf | " + d.source;
          var copy = {}; for (var k in init) copy[k] = init[k];
          copy.body = JSON.stringify(d);
          init = copy;
          return f0.call(this, input, init);
        }
      }
    } catch (e) { /* never break the form */ }
    return f0.apply(this, arguments);
  };

  // download buttons → email buttons (once we know the address; returning visitors without it still download)
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"), file = a && fileOf(a);
    if (!file || !email) return;
    e.preventDefault(); e.stopPropagation();
    deliver(file, a);
  }, true);
  var click0 = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {   // pages that start the download themselves (TOCFL)
    var file = fileOf(this);
    if (file && email) { deliver(file, null); return; }
    return click0.apply(this, arguments);
  };

  // wording: "Get the PDF ↓" → "Email me the PDF", "Download the HSK 1 PDF ↓" → "Email me the HSK 1 PDF"
  function word(el) {
    if (el.__mkpm || !el.textContent) return;
    var t = el.textContent, n = t.replace(/\s*\(ZIP\)/i, "").replace(/\s*[↓⬇]/g, "").trim();
    n = /^(Download|Get)\b/i.test(n) ? n.replace(/^(Download|Get)\b/i, "Email me") : el.tagName === "A" ? "Email me the " + n : n;   // "HSK 1 PDF ↓" → "Email me the HSK 1 PDF"
    if (n !== t) { if (el.children.length === 0) el.textContent = n; el.__mkpm = 1; }
  }
  function relabel() {
    document.querySelectorAll("form button[type=submit], form button:not([type])").forEach(function (b) { if (b.closest("form").querySelector("input[type=email]")) word(b); });
    if (email) document.querySelectorAll("a[href]").forEach(function (a) { if (fileOf(a)) word(a); });
  }
  var mo = new MutationObserver(function () { relabel(); });
  function start() { relabel(); mo.observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
