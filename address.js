/* KAI · Autocompletar direcciones con Google (Places API New, Maps JavaScript API).
   - Sugerencias de EE.UU. y México mientras se escribe; al escoger una se llenan los campos separados.
   - Usa "sesiones": las sugerencias no se cobran; Google cobra solo los datos de la dirección escogida
     (nivel Essentials: componentes, ubicación, id). Las primeras 10,000 al mes son gratis.
   - Si no hay llave, si Google falla o si la persona no encuentra su dirección, la forma sigue normal:
     se escribe a mano. Nunca bloquea nada.
   Uso: KADDR.attach(input, { cities: false, fill: function (a) { ... } })
        a = { street, line1, city, state, state_name, zip, country, lat, lng, place_id, formatted } */
(function () {
  var KEY = window.KAI_GMAPS_KEY || "";
  var REGIONS = ["us", "mx"];
  var LIB = null;
  function lang() { var l = (document.documentElement.lang || "es").slice(0, 2); return l === "en" ? "en" : "es"; }
  function T(es, en) { return lang() === "en" ? en : es; }
  function load() {
    if (!KEY) return Promise.reject(new Error("nokey"));
    if (LIB) return LIB;
    LIB = new Promise(function (res, rej) {
      window.__kaiGmReady = function () { res(); };
      var s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(KEY) + "&loading=async&v=weekly&libraries=places&language=" + lang() + "&callback=__kaiGmReady";
      s.async = true; s.onerror = function () { LIB = null; rej(new Error("load")); };
      document.head.appendChild(s);
    }).then(function () { return google.maps.importLibrary("places"); });
    return LIB;
  }
  function comp(list, type, short) {
    for (var i = 0; i < (list || []).length; i++) { var c = list[i]; if ((c.types || []).indexOf(type) >= 0) return short ? (c.shortText || c.longText || "") : (c.longText || c.shortText || ""); }
    return "";
  }
  function parse(place) {
    var C = place.addressComponents || [], loc = place.location;
    var num = comp(C, "street_number"), route = comp(C, "route", true) || comp(C, "route");
    var city = comp(C, "locality") || comp(C, "postal_town") || comp(C, "sublocality_level_1") || comp(C, "sublocality") || comp(C, "administrative_area_level_3") || comp(C, "administrative_area_level_2");
    var a = {
      street: ((comp(C, "country", true) || "").toUpperCase() === "US" ? [num, route] : [route, num]).filter(Boolean).join(" "), city: city,
      state: comp(C, "administrative_area_level_1", true), state_name: comp(C, "administrative_area_level_1"),
      zip: comp(C, "postal_code"), country: (comp(C, "country", true) || "").toUpperCase(),
      lat: loc ? +(typeof loc.lat === "function" ? loc.lat() : loc.lat).toFixed(6) : null,
      lng: loc ? +(typeof loc.lng === "function" ? loc.lng() : loc.lng).toFixed(6) : null,
      place_id: place.id || "", formatted: place.formattedAddress || ""
    };
    if (!a.street && a.formatted) a.street = a.formatted.split(",")[0];
    a.line1 = a.street;
    return a;
  }
  var CSS = ".kaddr-w{position:relative}.kaddr-dd{position:absolute;left:0;right:0;top:100%;z-index:60;margin-top:4px;background:#fff;border:1px solid #d9dde6;border-radius:10px;box-shadow:0 10px 28px rgba(11,31,75,.16);overflow:hidden;font:400 14.5px/1.35 var(--sans,system-ui)}" +
    ".kaddr-dd[hidden]{display:none}.kaddr-o{display:block;width:100%;text-align:left;background:none;border:0;border-top:1px solid #eef0f4;padding:11px 14px;cursor:pointer;color:#1d2433;font:inherit}.kaddr-o:first-child{border-top:0}" +
    ".kaddr-o b{color:#0b1f4b;font-weight:600}.kaddr-o small{display:block;color:#6b7488;font-size:12.5px;margin-top:1px}.kaddr-o.on,.kaddr-o:hover{background:#f6f3ea}" +
    ".kaddr-ft{display:flex;justify-content:space-between;gap:8px;padding:7px 14px;border-top:1px solid #eef0f4;background:#fafbfc;font-size:11.5px;color:#6b7488}.kaddr-ft button{background:none;border:0;padding:0;color:#0b1f4b;text-decoration:underline;font:inherit;cursor:pointer;text-align:left}.kaddr-ft span{white-space:nowrap}";
  function css() { if (document.getElementById("kaddr-css")) return; var s = document.createElement("style"); s.id = "kaddr-css"; s.textContent = CSS; document.head.appendChild(s); }

  function attach(input, opts) {
    if (!input || input.__kaddr || !KEY) return;
    input.__kaddr = true; opts = opts || {};
    css();
    var wrap = input.parentNode; if (getComputedStyle(wrap).position === "static") wrap.classList.add("kaddr-w");
    var dd = document.createElement("div"); dd.className = "kaddr-dd"; dd.hidden = true; dd.setAttribute("role", "listbox");
    input.insertAdjacentElement("afterend", dd);
    input.setAttribute("autocomplete", "off"); input.setAttribute("aria-autocomplete", "list");
    var token = null, timer = null, items = [], idx = -1, seq = 0, off = false, lib = null;
    function close() { dd.hidden = true; dd.innerHTML = ""; items = []; idx = -1; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function paint() {
      if (!items.length) { close(); return; }
      dd.innerHTML = items.map(function (p, i) {
        var main = p.mainText ? p.mainText.text : p.text.text, sec = p.secondaryText ? p.secondaryText.text : "";
        return '<button type="button" class="kaddr-o' + (i === idx ? " on" : "") + '" data-i="' + i + '" role="option"><b>' + esc(main) + "</b>" + (sec ? "<small>" + esc(sec) + "</small>" : "") + "</button>";
      }).join("") + '<div class="kaddr-ft"><button type="button" data-x="1">' + T("No la encuentro · la escribo yo", "Can't find it · I'll type it") + "</button><span>powered by Google</span></div>";
      dd.hidden = false;
    }
    function ask() {
      var q = input.value.trim(), my = ++seq;
      if (q.length < 3 || off) { close(); return; }
      load().then(function (L) {
        lib = L;
        if (!token) token = new L.AutocompleteSessionToken();
        var req = { input: q, sessionToken: token, includedRegionCodes: REGIONS, language: lang() };
        if (opts.cities) req.includedPrimaryTypes = ["(cities)"];
        return L.AutocompleteSuggestion.fetchAutocompleteSuggestions(req);
      }).then(function (r) {
        if (my !== seq || document.activeElement !== input) return;
        items = (r.suggestions || []).map(function (s) { return s.placePrediction; }).filter(Boolean).slice(0, 5); idx = -1; paint();
      }).catch(function (e) { close(); if (e && /nokey|load/.test(e.message)) off = true; });
    }
    function pick(i) {
      var p = items[i]; if (!p) return;
      close();
      var place = p.toPlace();   // la misma sesión: Google cobra solo estos datos
      place.fetchFields({ fields: ["addressComponents", "location", "id", "formattedAddress"] }).then(function () {
        token = null;
        var a = parse(place);
        try { opts.fill(a); } catch (e) { if (window.console) console.warn("kaddr", e); }
      }).catch(function () { token = null; });
    }
    input.addEventListener("input", function (e) { if (!e.isTrusted) return; clearTimeout(timer); timer = setTimeout(ask, 220); });   // solo lo que escribe la persona
    input.addEventListener("keydown", function (e) {
      if (dd.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); idx = (idx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; paint(); }
      else if (e.key === "Enter" && idx >= 0) { e.preventDefault(); pick(idx); }
      else if (e.key === "Escape") { close(); }
    });
    input.addEventListener("blur", function () { setTimeout(close, 180); });
    dd.addEventListener("pointerdown", function (e) { e.preventDefault(); });   // que el campo no pierda el foco antes del clic
    dd.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.x) { off = true; close(); input.focus(); return; }
      pick(+b.dataset.i);
    });
    input.addEventListener("focus", function () { load().catch(function () { off = true; }); }, { once: true });
  }
  // Pone un valor en un campo y avisa a la forma (para que se guarde y se valide igual que si lo escribieran)
  function set(el, v) {
    if (!el || v == null) return;
    if (el.tagName === "SELECT") { var ok = [].some.call(el.options, function (o) { return o.value === v; }); if (!ok) return false; }
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  /* Campos marcados en el HTML, sin código extra en cada forma:
     data-kaddr="cities" → sugiere ciudades; llena la ciudad y el [name=state] de la misma forma.
     data-kaddr="line"   → dirección en una sola línea (ej. lugar del evento); llena la dirección completa
                           y, si existen, los campos ocultos [name=lat], [name=lng], [name=place_id]
                           (con el prefijo de data-kaddr-geo, ej. data-kaddr-geo="church_"). */
  function auto(root) {
    if (!KEY || !root || !root.querySelectorAll) return;
    var L = [].slice.call(root.querySelectorAll("input[data-kaddr]")); if (root.matches && root.matches("input[data-kaddr]")) L.push(root);
    L.forEach(function (inp) {
      if (inp.__kaddr) return;
      var mode = inp.getAttribute("data-kaddr"), box = inp.closest("form") || inp.closest(".fb,.st-modal,.pe,section,body"), gp = inp.getAttribute("data-kaddr-geo") || "";
      var Q = function (n) { return box && box.querySelector('[name="' + n + '"]'); };
      attach(inp, { cities: mode === "cities", fill: function (a) {
        if (mode === "cities") { set(inp, a.city); var st = Q(inp.getAttribute("data-kaddr-state") || "state"); if (st) set(st, a.country === "US" ? a.state : (a.state_name || a.state)); return; }
        var line = a.formatted || [a.street, a.city, [a.state, a.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        set(inp, line.replace(/, (USA|EE\. UU\.|Estados Unidos|United States)$/, ""));
        ["lat", "lng", "place_id"].forEach(function (k) { var h = Q(gp + k); if (h) h.value = a[k] == null ? "" : a[k]; });
      } });
      inp.addEventListener("input", function (e) { if (e.isTrusted) ["lat", "lng", "place_id"].forEach(function (k) { var h = Q(gp + k); if (h) h.value = ""; }); });
    });
  }
  if (KEY) {
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) auto(n); }); }); }).observe(document.documentElement, { childList: true, subtree: true });
    if (document.readyState !== "loading") auto(document); else document.addEventListener("DOMContentLoaded", function () { auto(document); });
  }
  window.KADDR = { attach: attach, set: set, auto: auto, enabled: function () { return !!KEY; } };
})();
