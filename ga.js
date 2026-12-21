/* Google Analytics de KAI (propiedad kaie44.org). Reporte de visitas en Data Studio.
   - Solo cuenta en kaie44.org (no en la vista previa ni en localhost).
   - PRIVACIDAD: nunca manda a Google códigos personales. Quita lo que va después de "?" (menos utm_*)
     y recorta las direcciones que llevan código: /verify/…, /evr/…, /pago/…, /visita/…, /apply/a/…
     Los títulos también son fijos, porque el título de la página puede traer un nombre.
   - No cuenta el trabajo del equipo: /staff, /app/team, /checkin, /entrevista. */
(function () {
  var ID = "G-7CZ94RLRM9", OFF = "ga-disable-" + ID, SITE = "https://kaie44.org";
  if (location.hostname !== "kaie44.org") return;

  var TEAM = /^\/(staff|app\/team|checkin|entrevista)(\/|$)/;
  var NAME = {
    "/": "Inicio", "/vision": "Visión y Misión", "/leadership": "Liderazgo", "/faith": "Declaración de fe", "/events": "Eventos",
    "/contact": "Contacto", "/membership": "Área de Miembros", "/join": "Hazte miembro", "/apply": "Aplicación de membresía",
    "/instalar": "Instalar la app", "/app": "App", "/verify": "Verificar credencial", "/evr": "Mi registro a un evento",
    "/eval": "Evaluación de evento", "/fotos": "Fotos de evento", "/pago": "Pago", "/visita": "Visita", "/password": "Contraseña",
    "/trivia": "Trivia"
  };

  function clean() {
    var s = location.pathname.replace(/\/index\.html$/, "/").split("/").filter(Boolean), a = s[0] || "", ok = /^[a-z0-9-]{1,80}$/i;
    if (!a || a === "home") return "/";
    if (a === "install") a = "instalar";
    if ((a === "ev" || a === "events") && ok.test(s[1] || "")) return "/ev/" + s[1].toLowerCase();       // página pública del evento
    if (a === "ev") return "/events";
    if (a === "app" && s[1] === "events" && ok.test(s[2] || "")) return "/app/events/" + s[2].toLowerCase();
    if (a === "app" && /^(events|help|profile|inbox)$/.test(s[1] || "")) return "/app/" + s[1];
    return NAME["/" + a] ? "/" + a : "/otra";
  }
  function title(p) {
    if (NAME[p]) return NAME[p];
    if (/^\/ev\//.test(p)) return "Evento: " + p.slice(4);
    if (/^\/app\//.test(p)) return "App: " + p.slice(5);
    return "Otra página";
  }
  function utm() {
    var q = new URLSearchParams(location.search), o = [];
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) {
      var v = q.get(k); if (v && /^[\w .-]{1,80}$/.test(v)) o.push(k + "=" + encodeURIComponent(v));
    });
    return o.length ? "?" + o.join("&") : "";
  }
  function from() {                       // de qué sitio viene: solo el dominio; si viene del mismo sitio, la portada (sin código)
    try { var u = new URL(document.referrer); return u.hostname === location.hostname ? SITE + "/" : u.origin + "/"; } catch (e) { return ""; }
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  var started = false, last = null, ref = from();

  function hit() {
    if (TEAM.test(location.pathname)) { window[OFF] = true; last = null; return; }
    window[OFF] = false;
    var p = clean(); if (p === last) return;
    var d = { page_location: SITE + p + (started ? "" : utm()), page_title: title(p), page_referrer: ref };
    if (!started) {
      started = true;
      // El "set" va ANTES de "js": la etiqueta de Google arranca con "js" y, si no, manda la dirección completa por su cuenta.
      gtag("set", d);
      gtag("set", { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      gtag("js", new Date());
      gtag("config", ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: d.page_location, page_title: d.page_title, page_referrer: d.page_referrer });
      var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
      document.head.appendChild(s);
    } else {
      gtag("set", d);
      gtag("config", ID, { update: true, send_page_view: false, page_location: d.page_location, page_title: d.page_title, page_referrer: d.page_referrer });
    }
    gtag("event", "page_view", d);
    last = p; ref = d.page_location;
  }

  hit();
  window.addEventListener("kai:route", hit);
})();
