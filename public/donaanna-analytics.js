/* Doña Anna privacy-minimal discovery + CTA measurement.
 * Sends only coarse source, path, CTA category and verified-format public post codes to RealtyFlow.
 * No user IDs, email values, query strings or raw referrer URLs are sent.
 */
(function () {
  "use strict";
  var current = window.location;
  if (current.protocol !== "https:" || !/^(?:www\.)?donaanna\.com$/i.test(current.hostname)) return;

  var path = current.pathname || "/";
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 220 ||
      /[\x00-\x1f@?#]/.test(path) ||
      /^\/(?:api|app|olivia|b2b)(?:\/|\.|$)/i.test(path)) return;

  if (typeof navigator !== "undefined" && (navigator.globalPrivacyControl || navigator.doNotTrack === "1")) return;
  var raw = document.referrer || "";
  if (raw && raw.length <= 4096) {
    var source = null;
    var host = null;
    try {
      var ref = new URL(raw);
      if (ref.protocol === "https:" && !ref.username && !ref.password && !ref.port) {
        host = ref.hostname.toLowerCase();
        var known = [
          [/^gemini\.google\.com$/i, "google_gemini"],
          [/(^|\.)google\.(?:com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})$/i, "google_search"],
          [/(^|\.)bing\.com$/i, "bing_search"],
          [/(^|\.)chatgpt\.com$/i, "chatgpt"],
          [/^copilot\.microsoft\.com$/i, "microsoft_copilot"],
          [/(^|\.)perplexity\.ai$/i, "perplexity"],
          [/^search\.brave\.com$/i, "brave_search"],
          [/(^|\.)duckduckgo\.com$/i, "duckduckgo"]
        ];
        for (var i = 0; i < known.length; i++) {
          if (known[i][0].test(host)) { source = known[i][1]; break; }
        }
      }
    } catch (_) {}

    if (source && host) {
      var arrivalKey = "donaanna:search-discovery:" + path + ":" + source;
      var alreadyMeasured = false;
      try { alreadyMeasured = Boolean(window.sessionStorage.getItem(arrivalKey)); } catch (_) {}
      if (!alreadyMeasured) {
        void fetch("https://realtyflow.chatgenius.pro/api/public/search-discovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: path, referrer: "https://" + host + "/" }),
          keepalive: true
        }).then(function (response) {
          if (response.status !== 204) return;
          try {
            window.sessionStorage.setItem(arrivalKey, "1");
            window.sessionStorage.setItem("donaanna:discovery-source", source);
            window.sessionStorage.setItem("donaanna:discovery-landing", path);
          } catch (_) {}
        }).catch(function () {});
      }
    }
  }

  if (!document || typeof document.addEventListener !== "function") return;

  // Organic social. No cross-page identifier, cookies, persistent state or raw URL.
  // "read" counts an onward link click, not a completed read or a unique person.
  function organicEntry() {
    var params = new URLSearchParams(current.search || "");
    var channel = params.get("utm_source");
    if (channel === "ig") channel = "instagram";
    if (channel === "fb") channel = "facebook";
    var medium = params.get("utm_medium");
    var refHost = "";
    try { refHost = new URL(raw).hostname.toLowerCase(); } catch (_) {}
    var internal = /^(www\.)?donaanna\.com$/.test(refHost);
    var shortcut = internal && params.get("fra") === "forside" && new URL(raw).pathname === "/" &&
      (path === "/fra-instagram" || path === "/livet-pa-landet");
    if ((internal && !shortcut) || (medium && !/^(organic|social)$/.test(medium))) return;
    if (shortcut) channel = path === "/fra-instagram" ? "instagram" : "facebook";
    if (!channel && /(^|\.)instagram\.com$/.test(refHost)) channel = "instagram";
    if (!channel && /(^|\.)facebook\.com$/.test(refHost)) channel = "facebook";
    if (channel !== "facebook" && channel !== "instagram") return;
    if (window.performance && window.performance.getEntriesByType) {
      var nav = window.performance.getEntriesByType("navigation")[0];
      if (nav && (nav.type === "reload" || nav.type === "back_forward")) return;
    }
    var marker = params.get("utm_content") || "";
    // Only the public post code generated for this channel is eligible.
    var post = channel === "facebook" && /^camp_mrun_autopilot_donaanna_facebook_[0-9]{8}_h[0-9]{1,2}_[0-9]+_facebook$/.test(marker) ? marker : "";
    function count(kind, endpoint) {
      if (!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(endpoint) || endpoint.length > 136) return;
      void fetch("https://realtyflow.chatgenius.pro/api/public/donaanna-arrivals", {
        method:"POST", headers:{"Content-Type":"application/json"}, keepalive:true,
        credentials:"omit", referrerPolicy:"no-referrer",
        body: JSON.stringify({channel:channel, kind:kind, path:endpoint, content:kind==="arrival" ? post : ""})
      }).catch(function () {});
    }
    function visible() {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", visible);
      if (!shortcut) count("arrival", path.replace(/\/$/,"") || "/");
      var chosen = false;
      document.addEventListener("click",function (event) {
        if (chosen || !event.isTrusted || event.defaultPrevented || !event.target || !event.target.closest) return;
        var link = event.target.closest("main .da-shortcuts a, main .da-explore a, main .da-grove a, main .year-invite, .year-library a, main .da-trails a, main .da-panel-story, main.da-invite figcaption a, main .da-tip-link, main .follow, main .reading-cover, main .story a, .read-on a, .field-notes a, .card a, .related-journey a, .aside nav a");
        if (!link || !link.href) return;
        var dest = new URL(link.href);
        if (dest.origin !== current.origin || dest.pathname === "/" || dest.pathname === path) return;
        chosen = true;
        count("read", dest.pathname);
      },{passive:true});
    }
    document.addEventListener("visibilitychange", visible);
    visible();
  }
  try { organicEntry(); } catch (_) {}

  function classify(node) {
    var testId = node.getAttribute && node.getAttribute("data-testid");
    if (testId && /^b2b-portal/.test(testId)) {
      return { eventType: "next_step", target: "b2b_portal" };
    }

    var href = node.getAttribute && node.getAttribute("href");
    if (!href) return null;
    if (/^mailto:info@donaanna\.com(?:\?|$)/i.test(href)) {
      return { eventType: "email", target: "email_contact" };
    }
    if (href === "#tasting" || href === "/#tasting") {
      return { eventType: "contact", target: "tasting_interest" };
    }
    if (href === "#portfolio" || href === "/#portfolio") {
      return { eventType: "next_step", target: "verde_vivo" };
    }
    try {
      var url = new URL(href, current.origin);
      if (url.origin !== current.origin) return null;
      if (url.pathname === "/" && url.hash === "#tasting" && ["verde-vivo", "verde-alto", "raiz-antigua", "cocina-viva", "mesa-gordal-noble"].indexOf(url.searchParams.get("product")) !== -1) return { eventType: "contact", target: "tasting_interest" };
      if (url.pathname === "/guider") return { eventType: "next_step", target: "guide_hub" };
      if (url.pathname === "/olivenolje-for-restauranter") return { eventType: "next_step", target: "restaurant_guide" };
    } catch (_) {}
    return null;
  }

  function sendConversion(eventInfo) {
    var dedupeKey = "donaanna:conversion:" + path + ":" + eventInfo.target;
    try { if (window.sessionStorage.getItem(dedupeKey)) return; } catch (_) {}

    var discoverySource = null;
    var landingPath = null;
    try {
      discoverySource = window.sessionStorage.getItem("donaanna:discovery-source") || null;
      landingPath = window.sessionStorage.getItem("donaanna:discovery-landing") || null;
    } catch (_) {}

    void fetch("https://realtyflow.chatgenius.pro/api/public/conversion-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: eventInfo.eventType,
        target: eventInfo.target,
        path: path,
        discoverySource: discoverySource,
        landingPath: landingPath
      }),
      keepalive: true
    }).then(function (response) {
      if (response.status !== 204) return;
      try { window.sessionStorage.setItem(dedupeKey, "1"); } catch (_) {}
    }).catch(function () {});
  }

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || !form.matches || !form.matches('form[data-testid="tasting-request-form"]')) return;

    // A submit is only an ATTEMPT, never proof of delivery. The actual
    // product selector can differ from the URL's initial selection.
    // Read only this bounded non-personal category; never serialize the form.
    var productSlug = "";
    try {
      var productSelect = form.querySelector('select#tasting-product');
      var productNames = {
        "Verde Vivo": "verde-vivo",
        "Verde Alto": "verde-alto",
        "Raíz Antigua": "raiz-antigua",
        "Cocina Viva": "cocina-viva",
        "Mesa · Gordal Noble (planlagt)": "mesa-gordal-noble"
      };
      var selected = productSelect && typeof productSelect.value === "string" ? productSelect.value : "";
      if (Object.prototype.hasOwnProperty.call(productNames, selected)) productSlug = productNames[selected];
    } catch (_) {}

    sendConversion({
      eventType: "next_step",
      target: productSlug ? "tasting_form_attempt_" + productSlug : "tasting_form_attempt"
    });
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var node = target.closest("a[href],button[data-testid]");
    if (!node) return;
    var eventInfo = classify(node);
    if (!eventInfo) return;

    sendConversion(eventInfo);
  }, { passive: true });
})();
