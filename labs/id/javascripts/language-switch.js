/**
 * Page-aware language switch for Monsun Labs (EN at /labs/, ID at /labs/id/).
 * Rewrites native extra.alternate selector links so the peer page is used when
 * present; falls back to the target language homepage when the inventory marks
 * the peer as missing, or when the path is unknown / the map cannot be loaded.
 */
(function () {
  "use strict";

  var EN_ROOT = "https://monsun.io/labs/";
  var ID_ROOT = "https://monsun.io/labs/id/";
  var mapPromise = null;

  function normalizeRel(rel) {
    if (!rel) return "";
    rel = String(rel).replace(/^\//, "");
    if (rel && rel.slice(-1) !== "/") rel += "/";
    return rel;
  }

  function currentContext() {
    var canonEl = document.querySelector('link[rel="canonical"]');
    var canon = (canonEl && canonEl.getAttribute("href")) || window.location.href;
    try {
      var u = new URL(canon, window.location.href);
      canon = u.href;
    } catch (e) {
      /* keep canon */
    }
    if (canon.indexOf(ID_ROOT) === 0) {
      return { lang: "id", rel: normalizeRel(canon.slice(ID_ROOT.length)) };
    }
    if (canon.indexOf(EN_ROOT) === 0) {
      return { lang: "en", rel: normalizeRel(canon.slice(EN_ROOT.length)) };
    }
    var path = window.location.pathname || "/";
    if (path.indexOf("/labs/id/") === 0 || path === "/labs/id") {
      return {
        lang: "id",
        rel: normalizeRel(path.replace(/^\/labs\/id\/?/, ""))
      };
    }
    if (path.indexOf("/labs/") === 0) {
      return {
        lang: "en",
        rel: normalizeRel(path.replace(/^\/labs\/?/, ""))
      };
    }
    // Local preview of site/ or site/id/ without the /labs/ prefix.
    if (path === "/id" || path.indexOf("/id/") === 0) {
      return { lang: "id", rel: normalizeRel(path.replace(/^\/id\/?/, "")) };
    }
    return { lang: "en", rel: normalizeRel(path.replace(/^\//, "")) };
  }

  function mapCandidates() {
    var urls = [
      EN_ROOT + "language-map.json",
      ID_ROOT + "language-map.json",
      "/labs/language-map.json",
      "/labs/id/language-map.json",
      "/language-map.json",
      "/id/language-map.json"
    ];
    try {
      var path = window.location.pathname || "/";
      var parts = path.split("/").filter(Boolean);
      // Walk up from the current directory for local nested previews.
      for (var i = parts.length; i >= 0; i--) {
        var prefix = "/" + parts.slice(0, i).join("/");
        if (prefix !== "/") prefix += "/";
        urls.push(prefix + "language-map.json");
      }
    } catch (e) {
      /* ignore */
    }
    return urls;
  }

  function loadMap() {
    if (mapPromise) return mapPromise;
    mapPromise = (async function () {
      var urls = mapCandidates();
      for (var i = 0; i < urls.length; i++) {
        try {
          var res = await fetch(urls[i], { credentials: "same-origin" });
          if (res.ok) return await res.json();
        } catch (e) {
          /* try next */
        }
      }
      return { pages: {}, statuses: {} };
    })();
    return mapPromise;
  }

  function peerHref(targetLang, ctx, map) {
    var root = targetLang === "id" ? ID_ROOT : EN_ROOT;
    var statuses = (map && map.statuses) || {};
    var status = statuses[ctx.rel];
    // Only follow a peer when the inventory explicitly lists it.
    if (status === "translated" || status === "stub" || status === "needs-revision") {
      return root + ctx.rel;
    }
    return root;
  }

  function rewriteLinks() {
    var ctx = currentContext();
    var anchors = document.querySelectorAll(
      ".md-select__link[hreflang], a.md-select__link"
    );
    if (!anchors.length) return;

    loadMap().then(function (map) {
      anchors.forEach(function (a) {
        var lang = (a.getAttribute("hreflang") || "").toLowerCase();
        if (lang !== "en" && lang !== "id") return;
        if (lang === ctx.lang) {
          a.setAttribute("href", (lang === "id" ? ID_ROOT : EN_ROOT) + ctx.rel);
          return;
        }
        a.setAttribute("href", peerHref(lang, ctx, map));
      });
    });
  }

  function bind() {
    rewriteLinks();
    // Material/Zensical instant navigation replaces content without a full reload.
    if (typeof document$ !== "undefined" && document$.subscribe) {
      document$.subscribe(function () {
        rewriteLinks();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }
})();
