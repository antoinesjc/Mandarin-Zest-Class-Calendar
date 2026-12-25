/* Mandarin Zest email list: every sign-up form here posts to the Google Sheet (Apps Script). This file also sends a copy
   of each sign-up to the website's email list (Supabase mk-subscribe), so new subscribers can get our emails right away.
   Loaded by the pages with an email form; it changes nothing else about the request. */
(function () {
  if (window.__mkCapture) return; window.__mkCapture = 1;
  var LISTS = /script\.google\.com\/macros\/s\/(AKfycbwPWbx4|AKfycbzI5QAO)/;
  var TO = "https://eypehvhcqzhwssydvrhn.supabase.co/functions/v1/mk-subscribe";
  var f = window.fetch;
  if (!f) return;
  window.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      if (LISTS.test(url) && init && typeof init.body === "string") {
        var d = JSON.parse(init.body);
        if (d && d.email && (!/AKfycbzI5QAO/.test(url) || d.consent)) {
          f.call(window, TO, { method: "POST", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: init.body }).catch(function () {});
        }
      }
    } catch (e) { /* never block the form */ }
    return f.apply(this, arguments);
  };
})();
