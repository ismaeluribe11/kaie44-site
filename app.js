/* KAI · App para miembros (/app)
   App instalable (PWA): Inicio con la credencial, Eventos, Avisos y Perfil.
   Usa la misma sesión de Supabase que el Área de Miembros (members.js).
   Pestaña "Equipo" solo para quienes tienen rol en el panel. */
(function () {
  "use strict";

  var A = { st: "load", user: null, m: null, roles: [], events: null, flip: false, deferred: null, unread: 0, booted: false, tab: "home" };
  var SITE = location.origin;

  function L_() { try { return window.L === "es" ? "es" : "en"; } catch (e) { return "en"; } }
  function T(es, en) { return L_() === "es" ? es : en; }
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function sb() { return window.KAI && window.KAI.sb; }
  function standalone() {
    try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) { return false; }
  }
  function isIOS() { return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function d8(s) { if (!s) return null; var d = new Date(String(s).slice(0, 10) + "T12:00:00"); return isNaN(d) ? null : d; }
  function fdate(s, o) { var d = d8(s); return d ? d.toLocaleDateString(L_() === "es" ? "es-MX" : "en-US", o || { day: "numeric", month: "long", year: "numeric" }) : ""; }
  function fdt(s, o) { var d = new Date(s); return isNaN(d) ? "" : d.toLocaleString(L_() === "es" ? "es-MX" : "en-US", o); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function state(m) {
    var st = String(m.status || "active").toLowerCase();
    if (st !== "active") return "inactive";
    var v = d8(m.valid_through); if (v && v < new Date(new Date().toDateString())) return "expired";
    return "active";
  }

  var IC = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    team: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20c0-3 2.5-5 5-5s5 2 5 5M11 20c0-3 2.5-5 5-5s5 2 5 5"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M14 10h4M14 14h4M6 16c.8-1.5 5.2-1.5 6 0"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v7h-4M17 21v-1"/>',
    zoom: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg>"; }

  /* ---------- datos ---------- */
  async function load() {
    var c = sb();
    if (!c) { A.st = "down"; paint(); return; }
    var s = null;
    try { s = (await c.auth.getSession()).data.session; } catch (e) { s = null; }
    if (!s) { A.st = "out"; A.m = null; paint(); return; }
    A.user = s.user;
    var cached = store("kai-app-m"), first = A.st === "load";
    if (cached && cached.email && String(cached.email).toLowerCase() === String(s.user.email || "").toLowerCase()) A.m = cached;
    A.quiet = true;   // un solo repintado al terminar de cargar (evita parpadeos)
    var em = String(s.user.email || "").toLowerCase().replace(/[\\%_]/g, "\\$&");
    var pm = c.from("members").select("*").ilike("email", em).limit(1).maybeSingle().then(function (r) {
      if (r.error) throw r.error; A.m = r.data || null; A.st = r.data ? "in" : "none"; if (r.data) store("kai-app-m", r.data);
    }).catch(function () { A.st = A.m ? "in" : "down"; });
    var pr = c.rpc("staff_me").then(function (me) { A.me = me.data || null; A.roles = (me.data && me.data.roles) || []; }).catch(function () { A.roles = A.roles || []; });
    var slow = new Promise(function (ok) { setTimeout(ok, 4000); });
    await Promise.race([Promise.all([pm, pr, loadEvents(), loadInbox(), pushCheck(), loadCC()]).then(function () { return A.roles.length ? loadTeam() : null; }), slow]);
    if (A.st === "load") A.st = A.m ? "in" : "none";
    A.quiet = false;
    paint();
    if (!first && A.roles.length && !A.team) loadTeam();
  }
  async function loadEvents() {
    var c = sb(); if (!c) return;
    try {
      var r = await c.rpc("ev_public_list");
      var now = Date.now() - 6 * 3600e3;
      A.events = (r.data || []).filter(function (e) { return new Date(e.starts_at).getTime() >= now; })
        .sort(function (a, b) { return new Date(a.starts_at) - new Date(b.starts_at); });
    } catch (e) { A.events = A.events || []; }
    if (!A.quiet && (A.st === "in" || A.st === "none")) paint();
  }

  /* ---------- rutas ---------- */
  function sub() { var p = location.pathname.replace(/\/+$/, ""); var m = p.match(/^\/app\/?([a-z]*)/); return (m && m[1]) || "home"; }
  function sub2() { var m = location.pathname.match(/^\/app\/[a-z]+\/([a-z]+)/); return (m && m[1]) || ""; }
  function evSlug() { var m = location.pathname.match(/^\/app\/events\/([^\/?#]+)/); return m ? decodeURIComponent(m[1]) : ""; }
  function qn() { try { return +new URLSearchParams(location.search).get("n") || 0; } catch (e) { return 0; } }

  /* ---------- pintar ---------- */
  function paint() {
    var root = $("kapp"); if (!root) return;
    var tab = sub(); A.tab = tab;
    var key = tab + "/" + sub2(); if (key !== A.lastKey) { if (sub2()) A.cmp = null; if (A.lastKey && A.lastKey.split("/")[0] === tab) setTimeout(function () { window.scrollTo(0, 0); }, 0); A.lastKey = key; }
    var html = "";
    if (A.st === "load") html = '<div class="ka-load"><div class="ka-sp"></div>' + T("Cargando…", "Loading…") + "</div>";
    else if (A.st === "out") html = loginHTML();
    else if (A.st === "down") html = hero({ eb: "KAI", title: T("Sin conexión", "No connection") }) + '<div class="ka-empty"><h3>' + T("Sin conexión", "No connection") + "</h3><p>" + T("No pudimos conectar con KAI. Revise su internet e intente de nuevo.", "We couldn't reach KAI. Check your internet and try again.") + '</p><button class="ka-btn navy" data-a="retry">' + T("Intentar de nuevo", "Try again") + "</button></div>";
    else {
      if (tab === "events") html += evSlug() ? eventHTML(evSlug()) : eventsHTML();
      else if (tab === "inbox") html += inboxHTML();
      else if (tab === "profile") html += profileHTML();
      else if (tab === "help") html += helpHTML();
      else if (tab === "recursos") html += rsHTML();
      else if (tab === "team" && sub2() === "cc" && A.team && A.team.st === "ok") html += ccTeamHTML();
      else if (tab === "team" && sub2() === "visita" && A.team && A.team.st === "ok") html += visitNewHTML();
      else if (tab === "team" && sub2() === "seguimiento" && A.team && A.team.st === "ok") html += fuHTML();
      else if (tab === "team" && (sub2() === "entrevistas" || sub2() === "entrevista") && A.team && A.team.st === "ok") html += xiHTML();
      else if (tab === "team") html += sub2() === "aviso" ? composeHTML("notice") : sub2() === "reunion" ? composeHTML("meeting") : teamHTML();
      else html += homeHTML();
    }
    if (html !== A.lastHtml || !root.firstChild) { root.innerHTML = html; A.lastHtml = html; }
    if (A.lastTab !== tab) { root.classList.remove("ka-enter"); void root.offsetWidth; root.classList.add("ka-enter"); A.lastTab = tab; window.scrollTo(0, 0); }
    var nv = $("ka-navw");
    if (!nv) { nv = document.createElement("div"); nv.id = "ka-navw"; document.body.appendChild(nv); }
    nv.innerHTML = (A.st === "in" || A.st === "none") && document.body.classList.contains("is-app") ? navHTML(tab) : "";
    if (A.st === "out") wireLogin();
    if (tab === "team") { wireTeam(); if (sub2()) wireCompose(); if (sub2() === "entrevista") xiMount(); }
    if (tab === "inbox") inboxOpened();
    if (tab === "recursos") rsLoad();
    setBadge();
  }

  function rings() { return '<svg class="rg" viewBox="0 0 400 400" aria-hidden="true"><g fill="none" stroke="#e3bf63"><circle cx="200" cy="200" r="190" stroke-opacity=".10"/><circle cx="200" cy="200" r="150" stroke-opacity=".14"/><circle cx="200" cy="200" r="110" stroke-opacity=".18"/><circle cx="200" cy="200" r="70" stroke-opacity=".22"/></g></svg>'; }
  function hero(o) {
    var l = L_();
    return '<div class="ka-hero ' + (o.cls || "") + '">' + rings() + '<i class="glow"></i><div class="hb"><img class="lw" src="images/app-logo-h.png" alt="Kingdom Alliance International">' + (o.top || "") + "</div>" +
      '<div class="ht"><div class="tx">' + (o.eb ? "<small>" + o.eb + "</small>" : "") + "<h1>" + o.title + "</h1>" + (o.sub ? "<p>" + o.sub + "</p>" : "") + "</div>" + (o.side || "") + "</div>" + (o.extra || "") + "</div>";
  }
  function avatar(m, cls) {
    var ph = m && m.photo_url;
    return '<div class="ka-av ' + (cls || "") + '"' + (ph ? ' style="background-image:url(&quot;' + esc(ph) + '&quot;)">' : ">" + esc(first(m).charAt(0) || "K")) + "</div>";
  }
  function todayLong() { return cap(new Date().toLocaleDateString(L_() === "es" ? "es-MX" : "en-US", { weekday: "long", day: "numeric", month: "long" })); }

  function greet() { var h = new Date().getHours(); return h < 12 ? T("Buenos días", "Good morning") : h < 19 ? T("Buenas tardes", "Good afternoon") : T("Buenas noches", "Good evening"); }
  function first(m) { return firstName(m && m.full_name); }
  function firstName(s) { var w = String(s || "").trim().split(/\s+/), two = /^(luis|manuel|antonio|carlos|pablo|miguel|angel|ángel|alberto|eduardo|francisco|javier|ramon|ramón|enrique|daniel|david|josé|jose|maría|maria|elena|isabel|teresa|fernanda|guadalupe|luisa|cristina|eugenia|alejandra|andrea|gabriela|del)$/i; return w.length >= 3 && two.test(w[1]) && /^(josé|jose|juan|luis|maría|maria|ana|jesús|jesus|miguel|carlos|francisco|josé|rosa|martha|marta|luz)$/i.test(w[0]) ? w[0] + " " + (/^del$/i.test(w[1]) && w.length >= 4 ? w[1] + " " + w[2] : w[1]) : w[0] || ""; }

  function homeHTML() {
    var m = A.m;
    var h = hero({ cls: "home", eb: greet(), title: esc(first(m) || firstName(myName()) || T("Bienvenido", "Welcome")), sub: todayLong(), side: '<a href="/app/profile" class="avl" aria-label="' + T("Mi perfil", "My profile") + '">' + avatar(m || { full_name: myName() || (A.user && A.user.email) }) + "</a>" });
    if (m && window.KAI && window.KAI.cred) {
      var c = window.KAI.cred(m), st = state(m);
      h += '<div class="ka-credw"><div class="ka-cred' + (A.flip ? " back" : "") + '" data-a="flip" role="button" tabindex="0" aria-label="' + T("Voltear credencial", "Flip credential") + '"><div class="kc">' + (A.flip ? c.back : c.front) + "</div></div>" +
        '<div class="ka-flip"><span class="ka-ok' + (st === "active" ? "" : " bad") + '"><i>' + (st === "active" ? "✓" : "!") + "</i>" +
        (st === "active" ? T("Vigente · verificada por KAI", "Valid · verified by KAI") : st === "expired" ? T("Credencial vencida", "Credential expired") : T("Credencial inactiva", "Credential inactive")) +
        '</span><button data-a="qrfull">' + svg("qr") + T("Mostrar QR", "Show QR") + "</button></div></div>";
    } else {
      h += '<div class="ka-credw"><div class="ka-card ka-nocred"><h3>' + T("Su credencial aún no está activa", "Your credential isn't active yet") + "</h3><p>" +
        T("Se activa en cuanto se confirme su pago de membresía. Vea en qué paso va.", "It turns on as soon as your membership payment is confirmed. See which step you're on.") + '</p><a class="ka-btn tc wide" href="/app/profile" style="margin-top:14px">' + T("Ver mis pasos", "See my steps") + "</a></div></div>";
    }
    h += '<div class="ka-qa">' +
      qa("/app/events", "cal", "tc", T("Eventos", "Events")) +
      qa("/app/inbox", "bell", "gd", T("Avisos", "Notices"), A.unread) +
      qa("/app/profile", "card", "bl", T("Membresía", "Membership")) +
      (A.roles.length ? qa("/app/team", "team", "nv", T("Equipo", "Team"), A.tcount) : qa("/app/profile", "user", "nv", T("Perfil", "Profile"))) + "</div>";
    h += ccCardHome();
    var ev = (A.events || [])[0];
    if (ev) {
      var d = new Date(ev.starts_at), days = Math.ceil((d - new Date()) / 864e5);
      h += '<div class="ka-sec">' + T("Próximo evento", "Next event") + '</div><a class="ka-next" href="/app/events/' + encodeURIComponent(ev.slug) + '" style="background-image:url(&quot;' + esc(ev.photo_url || "images/mission.jpg") + '&quot;)">' +
        '<span class="cd">' + (days <= 0 ? T("¡Hoy!", "Today!") : days === 1 ? T("Mañana", "Tomorrow") : T("En " + days + " días", "In " + days + " days")) + "</span>" +
        '<div class="nb"><div class="dt"><b>' + esc(fdt(d, { month: "short" }).replace(".", "").toUpperCase()) + "</b><i>" + d.getDate() + "</i></div><div><h3>" + esc(evTitle(ev)) + "</h3><p>" + esc(cap(fdt(d, { weekday: "long", hour: "numeric", minute: "2-digit" }))) + (ev.venue ? " · " + esc(ev.venue) : "") + "</p></div></div>" +
        '<span class="go">' + (ev.open ? T("Registrarme", "Register") : T("Ver evento", "View event")) + " →</span></a>";
    }
    if (m && m.valid_through) {
      var end = d8(m.valid_through), start = new Date(end); start.setFullYear(start.getFullYear() - 1);
      var left = Math.max(0, Math.ceil((end - new Date()) / 864e5)), pct = Math.min(100, Math.max(left ? 3 : 0, 100 * left / Math.max(1, (end - start) / 864e5))), warn = left <= 30;
      h += '<div class="ka-sec">' + T("Mi membresía", "My membership") + '</div><a class="ka-mem' + (warn ? " warn" : "") + '" href="/app/profile"><div class="r1"><div><b>' + (state(m) !== "active" || left === 0 ? T("Renueve su membresía", "Renew your membership") : warn ? T("Renueve pronto", "Renew soon") : T("Activa y al día", "Active and current")) + "</b><span>" +
        T("Vigente hasta el ", "Valid through ") + esc(fdate(m.valid_through)) + '</span></div><div class="lf"><b>' + left + "</b><span>" + T("días restantes", "days left") + '</span></div></div><div class="bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>' + (warn ? '<span class="rn">' + T("Renovar ahora →", "Renew now →") + "</span>" : "") + "</a>";
    }
    h += installHTML();
    return h;
  }
  function qa(href, ic, c, label, n) { return '<a class="qa q-' + c + '" href="' + href + '"><span class="ic">' + svg(ic) + (n ? '<i class="ka-bdg">' + n + "</i>" : "") + "</span>" + label + "</a>"; }
  function tile(href, ic, b, s, cls, n) {
    return '<a class="ka-tile ' + (cls || "") + '" href="' + href + '"><div class="ic">' + svg(ic) + "</div><b>" + b + "</b><span>" + s + "</span>" + (n ? '<i class="ka-bdg">' + n + "</i>" : "") + "</a>";
  }
  function evTitle(e) { return L_() === "en" ? (e.title_en || e.title) : (e.title || e.title_en); }

  function installHTML() {
    if (standalone() || store("kai-app-inst-x")) return "";
    var steps = isIOS()
      ? "<ol><li>" + T("Toque <b>Compartir</b> (el cuadro con la flecha) abajo en Safari.", "Tap <b>Share</b> (the square with the arrow) in Safari.") + "</li><li>" +
        T("Elija <b>Agregar a pantalla de inicio</b>.", "Choose <b>Add to Home Screen</b>.") + "</li><li>" + T("Toque <b>Agregar</b>. ¡Listo! KAI queda junto a sus apps.", "Tap <b>Add</b>. Done! KAI sits with your apps.") + "</li></ol>"
      : A.deferred ? '<button class="ka-btn gold" data-a="install">' + T("Instalar KAI", "Install KAI") + "</button>"
      : "<ol><li>" + T("Abra el menú del navegador (⋮).", "Open the browser menu (⋮).") + "</li><li>" + T("Elija <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.", "Choose <b>Install app</b> or <b>Add to Home screen</b>.") + "</li></ol>";
    return '<div class="ka-card ka-inst"><button class="x" data-a="instx" aria-label="' + T("Cerrar", "Close") + '">×</button><h3>' +
      T("Lleve KAI en su pantalla de inicio", "Keep KAI on your home screen") + "</h3><p>" +
      T("Abra su credencial con un toque, aun sin internet, y reciba los avisos de KAI.", "Open your credential in one tap, even offline, and get KAI notices.") + "</p>" + steps + "</div>";
  }

  function eventsHTML() {
    var h = hero({ cls: "sm", eb: T("Comunidad", "Community"), title: T("Eventos", "Events"), sub: T("Conéctese con otros pastores", "Connect with fellow pastors") });
    if (!A.events) return h + '<div class="ka-load"><div class="ka-sp"></div></div>';
    if (!A.events.length) return h + emptyHTML("cal", T("Sin eventos por ahora", "No events right now"), T("Cuando KAI anuncie un evento, aparecerá aquí.", "When KAI announces an event, it will show up here."));
    return h + '<div class="ka-list">' + A.events.map(function (e, i) {
      var cx = String(e.status || "") === "cancelled", d = new Date(e.starts_at), days = Math.ceil((d - new Date()) / 864e5);
      return '<a class="ka-ev" href="/app/events/' + encodeURIComponent(e.slug) + '" style="--i:' + i + ';background-image:url(&quot;' + esc(e.photo_url || "images/mission.jpg") + '&quot;)">' +
        '<div class="dt"><b>' + esc(fdt(d, { month: "short" }).replace(".", "").toUpperCase()) + "</b><i>" + d.getDate() + "</i></div>" +
        (cx ? '<span class="cd cx">' + T("Cancelado", "Cancelled") + "</span>" : '<span class="cd">' + (days <= 0 ? T("¡Hoy!", "Today!") : days === 1 ? T("Mañana", "Tomorrow") : T("En " + days + " días", "In " + days + " days")) + "</span>") +
        '<div class="bd"><h3>' + esc(evTitle(e)) + '</h3><p>' + svg("cal") + esc(cap(fdt(d, { weekday: "long", hour: "numeric", minute: "2-digit" }))) + "</p>" + (e.venue ? "<p>" + svg("pin") + esc(e.venue) + "</p>" : "") +
        (cx ? "" : '<span class="go">' + (e.open ? T("Registrarme", "Register") : T("Ver detalles", "View details")) + " →</span>") + "</div></a>";
    }).join("") + "</div>";
  }

  function eventHTML(slug) {
    var e = (A.events || []).filter(function (x) { return x.slug === slug; })[0];
    var back = '<a class="ka-evback" href="/app/events">' + svg("back") + T("Eventos", "Events") + "</a>";
    if (!e) return back + (A.events ? emptyHTML("cal", T("Evento no disponible", "Event not available"), T("Puede que ya haya pasado o que se haya quitado.", "It may have already happened or been removed.")) : '<div class="ka-load"><div class="ka-sp"></div></div>');
    var d = new Date(e.starts_at), en = e.ends_at ? new Date(e.ends_at) : null, cx = String(e.status || "") === "cancelled";
    var desc = L_() === "en" ? (e.description_en || e.description) : (e.description || e.description_en);
    var note = L_() === "en" ? (e.arrive_note_en || e.arrive_note) : (e.arrive_note || e.arrive_note_en);
    var place = [e.venue, e.address].filter(Boolean).join(", ");
    var z = function (x) { return x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); };
    var gcal = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(evTitle(e)) + "&dates=" + z(d) + "/" + z(en || new Date(d.getTime() + 3 * 36e5)) + "&location=" + encodeURIComponent(place) + "&details=" + encodeURIComponent("https://www.kaie44.org/ev/" + e.slug);
    var h = '<div class="ka-evh" style="background-image:url(&quot;' + esc(e.photo_url || "images/mission.jpg") + '&quot;)">' + back +
      '<div class="bd"><div class="dt"><b>' + esc(fdt(d, { month: "short" }).replace(".", "").toUpperCase()) + "</b><i>" + d.getDate() + "</i></div><h1>" + esc(evTitle(e)) + "</h1></div></div>";
    h += '<div class="ka-card ka-evi"><dl class="ka-dl">' +
      "<div><dt>" + svg("cal") + T("Cuándo", "When") + "</dt><dd>" + esc(cap(fdt(d, { weekday: "long", day: "numeric", month: "long" }))) + "<br>" + esc(fdt(d, { hour: "numeric", minute: "2-digit" })) + (en ? " – " + esc(fdt(en, { hour: "numeric", minute: "2-digit" })) : "") + "</dd></div>" +
      (place ? "<div><dt>" + svg("pin") + T("Dónde", "Where") + "</dt><dd>" + (e.venue ? "<b>" + esc(e.venue) + "</b><br>" : "") + esc(e.address || "") + "</dd></div>" : "") + "</dl>";
    if (cx) h += '<p class="ka-msg err">' + T("Este evento fue cancelado.", "This event was cancelled.") + (e.cancel_reason ? " " + esc(e.cancel_reason) : "") + "</p>";
    else h += (e.open ? '<a class="ka-btn tc wide" href="/ev/' + encodeURIComponent(e.slug) + '">' + T("Registrarme", "Register") + "</a>" : '<p class="ka-msg">' + (e.full ? T("Cupo lleno.", "This event is full.") : T("El registro en línea está cerrado.", "Online registration is closed.")) + ' <a href="/ev/' + encodeURIComponent(e.slug) + '">' + T("Ver mi registro", "See my registration") + "</a></p>") +
      '<div class="ka-evbt">' + (e.address ? '<a class="ka-btn line full" target="_blank" rel="noopener" href="' + (isAndroid() ? "https://www.google.com/maps/search/?api=1&query=" : "https://maps.apple.com/?q=") + encodeURIComponent(place) + '">' + svg("pin") + T("Cómo llegar", "Directions") + "</a>" : "") +
      (isAndroid() ? "" : '<a class="ka-btn line' + (isIOS() ? " full" : "") + '" href="' + calUrl({ t: evTitle(e), s: d, e: en || new Date(d.getTime() + 3 * 36e5), l: place, d: T("Detalles y registro: ", "Details and registration: ") + "https://www.kaie44.org/ev/" + e.slug, id: "ev-" + e.slug }) + '" data-ext="1">' + svg("cal") + calLbl() + "</a>") +
      (isIOS() ? "" : '<a class="ka-btn line' + (isAndroid() ? " full" : "") + '" target="_blank" rel="noopener" href="' + gcal + '">' + svg("cal") + (isAndroid() ? T("Agregar a Google Calendar", "Add to Google Calendar") : "Google") + "</a>") + "</div>";
    h += "</div>";
    if (note) h += '<div class="ka-sec">' + T("Al llegar", "When you arrive") + '</div><div class="ka-card ka-evtx">' + esc(note).replace(/\n/g, "<br>") + "</div>";
    if (desc) h += '<div class="ka-sec">' + T("Detalles", "Details") + '</div><div class="ka-card ka-evtx">' + esc(desc).replace(/\n/g, "<br>") + "</div>";
    return h;
  }

  /* ---------- Avisos (bandeja del miembro) ---------- */
  async function loadInbox() {
    var c = sb(); if (!c) return;
    try {
      var r = await c.rpc("my_notices"); if (r.error) throw r.error;
      A.inbox = r.data || { rows: [], unread: 0 };
      A.unread = A.inbox.unread || 0;
    } catch (e) { A.inbox = A.inbox || { rows: [], unread: 0, off: true }; }
    if (!A.quiet && (A.st === "in" || A.st === "none")) paint();
  }
  function inboxOpened() {
    var id = qn();
    if (id && A.inbox) {
      var n = (A.inbox.rows || []).filter(function (x) { return x.id === id; })[0]; if (n && !n.read) markRead(n);
      if (n && /^\/app\/(help|team\/cc)\/\d+$/.test(n.url || "")) { A.ccOne = null; A.ccT1 = null; setTimeout(function () { KGO(n.url, true); }, 0); }
    }
  }
  async function markRead(n) {
    n.read = true; A.unread = Math.max(0, (A.unread || 0) - 1); if (A.inbox) A.inbox.unread = A.unread; setBadge();
    try { await sb().rpc("notice_read", { p_id: n.id }); } catch (e) {}
  }
  function agoT(s) {
    var m = (Date.now() - new Date(s).getTime()) / 6e4;
    if (m < 1) return T("Ahora", "Now"); if (m < 60) return T("Hace " + Math.floor(m) + " min", Math.floor(m) + " min ago");
    if (m < 1440) return T("Hace " + Math.floor(m / 60) + " h", Math.floor(m / 60) + " h ago");
    return cap(fdt(s, { day: "numeric", month: "short" }));
  }
  function meetWhen(n) { return cap(fdt(n.starts_at, { weekday: "long", day: "numeric", month: "long" })) + " · " + fdt(n.starts_at, { hour: "numeric", minute: "2-digit" }); }
  function isAndroid() { return /Android/i.test(navigator.userAgent); }
  function calLbl() { return isIOS() ? T("Agregar a Calendario", "Add to Calendar") : /Macintosh/.test(navigator.userAgent) ? T("Calendario Apple", "Apple Calendar") : T("Otro calendario", "Other calendar"); }
  function calUrl(o) {
    var q = ["t=" + encodeURIComponent(o.t || ""), "s=" + encodeURIComponent(new Date(o.s).toISOString())];
    if (o.e) q.push("e=" + encodeURIComponent(new Date(o.e).toISOString()));
    if (o.l) q.push("l=" + encodeURIComponent(o.l)); if (o.d) q.push("d=" + encodeURIComponent(String(o.d).slice(0, 1200)));
    if (o.u) q.push("u=" + encodeURIComponent(o.u)); if (o.id) q.push("id=" + encodeURIComponent(o.id));
    return "/cal.ics?" + q.join("&");
  }
  function icsHref(n) {
    var s = new Date(n.starts_at);
    return calUrl({ t: n.title, s: s, e: new Date(s.getTime() + (n.minutes || 60) * 6e4), l: n.zoom_url || "", d: (n.body ? n.body + "\n\n" : "") + (n.zoom_url ? "Zoom: " + n.zoom_url : ""), u: n.zoom_url || "", id: "n" + n.id });
  }
  function gcalHref(n) {
    var z = function (d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }, s = new Date(n.starts_at), e = new Date(s.getTime() + (n.minutes || 60) * 6e4);
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(n.title) + "&dates=" + z(s) + "/" + z(e) + "&details=" + encodeURIComponent((n.body || "") + (n.zoom_url ? "\n\nZoom: " + n.zoom_url : ""));
  }

  function inboxHTML() {
    var id = qn(), ib = A.inbox;
    if (id && ib) { var one = (ib.rows || []).filter(function (x) { return x.id === id; })[0]; if (one) return noticeHTML(one); }
    var h = hero({ cls: "sm", eb: T("Bandeja", "Inbox"), title: T("Avisos", "Notices"), sub: A.unread ? T(A.unread + (A.unread === 1 ? " sin leer" : " sin leer"), A.unread + " unread") : T("Mensajes del equipo y recordatorios", "Team messages and reminders") });
    h += pushCardHTML();
    if (!ib) return h + '<div class="ka-load"><div class="ka-sp"></div></div>';
    var rows = ib.rows || [];
    if (!rows.length) return h + '<div class="ka-empty art"><div class="bub"><i class="b1"></i><i class="b2"></i><i class="b3">' + svg("bell") + "</i></div><h3>" + T("Todo al día", "All caught up") + "</h3><p>" +
      T("Aquí le llegarán los mensajes del equipo de KAI, las invitaciones a reuniones y los recordatorios.", "Messages from the KAI team, meeting invitations and reminders will appear here.") + "</p></div>";
    if (A.unread) h += '<div class="kn-bar"><span>' + T("Recientes", "Recent") + '</span><button data-a="readall">' + T("Marcar todo como leído", "Mark all as read") + "</button></div>";
    return h + '<div class="kn-list">' + rows.map(function (n, i) {
      var meet = n.kind === "meeting";
      return '<a class="kn' + (n.read ? "" : " new") + (meet ? " meet" : "") + '" href="/app/inbox?n=' + n.id + '" style="--i:' + i + '"><span class="ic">' + svg(meet ? "cal" : "bell") + "</span><span class=\"tx\"><b>" + esc(n.title) + "</b>" +
        "<small>" + (meet ? esc(meetWhen(n)) + (n.cancelled ? " · " + T("Cancelada", "Cancelled") : n.rsvp === "yes" ? " · ✓ " + T("Asistiré", "Going") : n.rsvp === "no" ? " · " + T("No puedo", "Can't go") : "") : esc(n.body || "")) + "</small>" +
        '<em>' + esc(n.from || "KAI") + " · " + esc(agoT(n.at)) + "</em></span>" + (n.read ? "" : '<i class="dot"></i>') + "</a>";
    }).join("") + "</div>";
  }
  function noticeHTML(n) {
    var meet = n.kind === "meeting", past = meet && new Date(n.starts_at).getTime() + (n.minutes || 60) * 6e4 < Date.now();
    var h = '<div class="kn-top"><a href="/app/inbox" class="bk">' + svg("back") + T("Avisos", "Notices") + "</a></div>";
    h += '<div class="kn-det' + (meet ? " meet" : "") + '"><span class="tag">' + (meet ? T("Invitación · Reunión", "Invitation · Meeting") : T("Aviso", "Notice")) + "</span><h1>" + esc(n.title) + "</h1>" +
      '<p class="by">' + T("De ", "From ") + esc(n.from || "KAI") + " · " + esc(agoT(n.at)) + "</p>";
    if (meet) {
      h += '<div class="when"><div class="dt"><b>' + esc(fdt(n.starts_at, { month: "short" }).replace(".", "").toUpperCase()) + "</b><i>" + new Date(n.starts_at).getDate() + "</i></div><div><b>" + esc(cap(fdt(n.starts_at, { weekday: "long", day: "numeric", month: "long" }))) + "</b><span>" +
        esc(fdt(n.starts_at, { hour: "numeric", minute: "2-digit" })) + (n.minutes ? " · " + n.minutes + " min" : "") + (n.zoom_url ? " · Zoom" : "") + "</span></div></div>";
    }
    if (n.body) h += '<div class="msg">' + esc(n.body).replace(/\n/g, "<br>") + "</div>";
    if (meet && n.cancelled) h += '<div class="kn-cx">' + T("Esta reunión se canceló.", "This meeting was cancelled.") + "</div>";
    else if (meet && !past) {
      h += '<div class="kn-acts">' + (n.zoom_url ? '<a class="ka-btn zoom wide" href="' + esc(n.zoom_url) + '" target="_blank" rel="noopener">' + svg("zoom") + T("Abrir Zoom", "Open Zoom") + "</a>" : "") +
        (isIOS() ? '<a class="ka-btn line wide" href="' + icsHref(n) + '" data-ext="1">' + svg("cal") + calLbl() + "</a>" : isAndroid() ? '<a class="ka-btn line wide" href="' + gcalHref(n) + '" target="_blank" rel="noopener">' + svg("cal") + T("Agregar a Google Calendar", "Add to Google Calendar") + "</a>"
          : '<div class="two"><a class="ka-btn line" href="' + icsHref(n) + '" data-ext="1">' + svg("cal") + calLbl() + '</a><a class="ka-btn line" href="' + gcalHref(n) + '" target="_blank" rel="noopener">Google</a></div>') +
        '<div class="rs"><b>' + T("¿Podrá asistir?", "Will you attend?") + '</b><div class="two"><button class="ka-btn ' + (n.rsvp === "yes" ? "ok on" : "line") + '" data-a="rsvp" data-v="yes" data-id="' + n.id + '">✓ ' + T("Asistiré", "I'll be there") + '</button><button class="ka-btn ' + (n.rsvp === "no" ? "no on" : "line") + '" data-a="rsvp" data-v="no" data-id="' + n.id + '">' + T("No puedo", "Can't make it") + "</button></div>" +
        (n.invited ? '<p class="cnt">' + T(n.yes + " de " + n.invited + " confirmaron", n.yes + " of " + n.invited + " confirmed") + "</p>" : "") + "</div></div>";
    } else if (n.url && /^\//.test(n.url)) h += '<a class="ka-btn tc wide" href="' + esc(n.url) + '">' + T("Abrir", "Open") + " →</a>";
    return h + "</div>";
  }

  /* ---------- Activar avisos en este celular ---------- */
  function pushState() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIOS() && !standalone() ? "install" : "nosup";
    if (Notification.permission === "denied") return "denied";
    if (Notification.permission === "granted" && A.pushOn) return "on";
    return "off";
  }
  function pushCardHTML() {
    var st = pushState();
    if (st === "on") return '<div class="kpu on"><span class="ic">' + svg("bell") + "</span><div><b>" + T("Avisos activados", "Notices are on") + "</b><span>" + T("Le llegarán a este celular aunque la app esté cerrada.", "They'll reach this phone even when the app is closed.") + "</span></div></div>";
    if (st === "nosup") return "";
    var p = st === "install" ? T("Primero agregue KAI a su pantalla de inicio (Compartir → Agregar a pantalla de inicio) y ábrala desde el ícono.", "First add KAI to your home screen (Share → Add to Home Screen) and open it from the icon.")
      : st === "denied" ? T("Los avisos están bloqueados. Actívelos en Ajustes → Notificaciones → KAI.", "Notices are blocked. Turn them on in Settings → Notifications → KAI.")
      : T("Reciba los avisos del equipo y los recordatorios de reuniones en su celular, con el numerito sobre el ícono.", "Get team notices and meeting reminders on your phone, with a badge on the icon.");
    return '<div class="kpu"><span class="ic">' + svg("bell") + "</span><div><b>" + T("Active los avisos", "Turn on notices") + "</b><span>" + p + "</span>" +
      (st === "off" ? '<button class="ka-btn tc" data-a="pushon">' + T("Activar avisos", "Turn on notices") + "</button>" : "") + '<p class="ka-msg" id="kp-m"></p></div></div>';
  }
  function b64u(s) { var p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  async function pushCheck() {
    try { if (!("serviceWorker" in navigator) || Notification.permission !== "granted") return; var r = await navigator.serviceWorker.ready; var s = await r.pushManager.getSubscription(); A.pushOn = !!s; if (s) saveSub(s); } catch (e) {}
  }
  async function saveSub(s) {
    var j = s.toJSON(); try { await sb().rpc("push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 180) }); } catch (e) {}
  }
  async function swReg() {
    var r = await navigator.serviceWorker.getRegistration();
    if (!r) r = await navigator.serviceWorker.register("/sw.js");
    return await Promise.race([navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error("sw-timeout")); }, 8000); })]);
  }
  function pushOn() {
    var m = $("kp-m"), btn = document.querySelector('[data-a="pushon"]');
    function say(t, ok) { if (m) { m.textContent = t; m.className = "ka-msg" + (ok ? "" : " err"); } if (btn) { btn.disabled = false; btn.textContent = T("Activar avisos", "Turn on notices"); } }
    if (m) { m.textContent = T("Un momento…", "One moment…"); m.className = "ka-msg"; }
    if (btn) btn.textContent = T("Activando…", "Turning on…");
    // iPhone: el permiso se pide en el mismo instante del toque, antes de cualquier espera.
    var ask;
    try { ask = Notification.requestPermission(); } catch (e) { ask = Promise.resolve(Notification.permission); }
    var key = sb().rpc("kai_vapid_public");
    return Promise.resolve(ask).then(async function (perm) {
      if (perm === "denied") { paint(); return; }
      if (perm !== "granted") { say(T("Toque \"Permitir\" cuando el teléfono pregunte.", "Tap \"Allow\" when your phone asks.")); return; }
      var k = await key; if (k.error || !k.data) { say(T("Los avisos aún no están listos. Intente más tarde.", "Notices aren't ready yet. Try again later.")); return; }
      var reg = await swReg();
      var s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k.data) });
      await saveSub(s); A.pushOn = true; paint();
    }).catch(function (e) {
      say(T("No se pudo activar (" + ((e && e.message) || e) + "). Cierre la app y ábrala de nuevo.", "Couldn't turn them on (" + ((e && e.message) || e) + "). Close the app and open it again."));
    });
  }

  /* ---------- Enviar aviso / Nueva reunión (equipo) ---------- */
  var TPL = [
    ["Bienvenida", "Welcome", "¡Bienvenido a la familia KAI!", "Su membresía fue aprobada. Abra la app para ver su credencial y los próximos eventos."],
    ["Recordatorio de evento", "Event reminder", "Recordatorio: ", "¡Lo esperamos! Su boleto está en la pestaña Eventos de la app."],
    ["Aviso al Board", "Board notice", "Junta del Board", "Junta del Board el jueves a las 7 p. m. por Zoom. Confirme su asistencia."],
    ["Credencial activa", "Credential active", "Su credencial ya está activa", "Ábrala en la app cuando la necesite. También puede mostrar el código QR."],
    ["Renovación", "Renewal", "Su membresía vence pronto", "Renueve en un toque desde la app para mantener su credencial activa."],
    ["Oración", "Prayer", "Oremos juntos", ""]
  ];
  function C() { return A.cmp || (A.cmp = { aud: "board", people: [], when: "now", tpl: -1 }); }
  function composeHTML(kind) {
    var c = C(), meet = kind === "meeting"; c.kind = kind;
    if (meet && !c.mInit) { c.mInit = 1; c.aud = "board"; c.title = c.title || T("Reunión del Board", "Board meeting"); c.minutes = c.minutes || 60; }
    if (c.done) return doneHTML();
    var h = '<div class="kn-top"><a href="/app/team" class="bk" data-a="cmpx">' + svg("back") + T("Equipo", "Team") + "</a></div>";
    h += '<div class="kc-h"><span class="ic ' + (meet ? "nv" : "tc") + '">' + (meet ? svg("zoom") : svg("send")) + "</span><div><h1>" + (meet ? T("Nueva reunión", "New meeting") : T("Enviar aviso", "Send notice")) + "</h1><p>" +
      (meet ? T("Zoom, calendario y confirmación en un solo paso.", "Zoom, calendar and RSVP in one step.") : T("Llega como notificación; a quien no la tiene activada, por correo.", "Arrives as a notification; by email to anyone without them on.")) + "</p></div></div>";
    // A quién
    var opts = [].concat([["board", T("Board general", "General Board")], ["exec", T("Board ejecutivo", "Executive Board")]],
      has("admin", "president") ? [["all", T("Todos los miembros", "All members")]] : [],
      !meet && has("admin", "president", "membership") ? [["event", T("Un evento", "An event")]] : [], [["people", T("Personas", "People")]]);
    h += '<div class="kc-sec">' + (meet ? T("Invitados", "Guests") : T("¿A quién?", "To whom?")) + '</div><div class="kc-chips">' + opts.map(function (o) { return '<button data-a="aud" data-v="' + o[0] + '" class="' + (c.aud === o[0] ? "on" : "") + '">' + o[1] + "</button>"; }).join("") + "</div>";
    if (c.aud === "event") h += '<select class="kc-in" id="kc-ev"><option value="">' + T("Elija el evento…", "Choose the event…") + "</option>" + (A.events || []).map(function (e) { return '<option value="' + esc(e.slug) + '"' + (c.event === e.slug ? " selected" : "") + ">" + esc(evTitle(e)) + "</option>"; }).join("") + "</select>";
    if (c.aud === "people" || meet) {
      h += '<div class="kc-ppl">' + c.people.map(function (p, i) { return '<span>' + esc(p.name || p.email) + '<button data-a="pdel" data-i="' + i + '" aria-label="' + T("Quitar", "Remove") + '">×</button></span>'; }).join("") +
        '<input id="kc-q" class="kc-in" placeholder="' + (meet ? T("Agregar a un pastor (nombre o correo)…", "Add a pastor (name or email)…") : T("Buscar por nombre o correo…", "Search by name or email…")) + '" autocomplete="off"><div id="kc-res" class="kc-res"></div></div>';
    }
    if (!meet) {
      h += '<div class="kc-sec">' + T("Mensajes listos", "Ready-made messages") + '</div><div class="kc-tpl">' + TPL.map(function (t, i) { return '<button data-a="tpl" data-i="' + i + '" class="' + (c.tpl === i ? "on" : "") + '">' + (L_() === "es" ? t[0] : t[1]) + "</button>"; }).join("") + "</div>";
      if (c.tpl === 1 && c.aud !== "event" && (A.events || []).length > 1) h += '<div class="kc-sec">' + T("¿De cuál evento?", "Which event?") + '</div><select class="kc-in" id="kc-tev">' + A.events.map(function (e) { return '<option value="' + esc(e.slug) + '"' + (c.tplEv === e.slug ? " selected" : "") + ">" + esc(evTitle(e)) + " · " + esc(fdt(e.starts_at, { day: "numeric", month: "short" })) + "</option>"; }).join("") + "</select>";
    }
    h += '<div class="kc-sec">' + T("Título", "Title") + '</div><input class="kc-in" id="kc-t" maxlength="120" value="' + esc(c.title || "") + '" placeholder="' + (meet ? T("Ej. Conversación de bienvenida", "E.g. Welcome conversation") : T("Ej. Cena Navideña este domingo", "E.g. Christmas Dinner this Sunday")) + '">';
    if (meet) {
      h += '<div class="kc-sec">' + T("Día", "Day") + '</div><input class="kc-in" id="kc-d" type="date" value="' + esc(c.date || "") + '"><div class="kc-row3"><div><div class="kc-sec">' + T("Hora", "Time") + '</div><input class="kc-in" id="kc-h" type="time" value="' + esc(c.time || "19:00") + '"></div><div><div class="kc-sec">' + T("Duración", "Length") + '</div><select class="kc-in" id="kc-m">' +
        [30, 45, 60, 90].map(function (x) { return '<option value="' + x + '"' + (+c.minutes === x ? " selected" : "") + ">" + x + " min</option>"; }).join("") + "</select></div></div>" +
        '<div class="kc-sec">' + T("Enlace de Zoom", "Zoom link") + '</div><input class="kc-in" id="kc-z" type="url" inputmode="url" value="' + esc(c.zoom || "") + '" placeholder="https://zoom.us/j/…">';
    }
    h += '<div class="kc-sec">' + (meet ? T("Nota (opcional)", "Note (optional)") : T("Mensaje", "Message")) + '</div><textarea class="kc-in" id="kc-b" rows="' + (meet ? 3 : 5) + '" maxlength="2000" placeholder="' + (meet ? T("Ej. Traiga su Biblia y sus preguntas.", "E.g. Bring your questions.") : T("Escriba el mensaje…", "Write the message…")) + '">' + esc(c.body || "") + "</textarea>";
    if (!meet) {
      h += '<div class="kc-sec">' + T("¿Cuándo?", "When?") + '</div><div class="ka-seg"><button data-a="when" data-v="now" aria-pressed="' + (c.when === "now") + '">' + T("Ahora", "Now") + '</button><button data-a="when" data-v="later" aria-pressed="' + (c.when === "later") + '">' + T("Programar", "Schedule") + "</button></div>" +
        (c.when === "later" ? '<input class="kc-in" id="kc-at" type="datetime-local" value="' + esc(c.at || "") + '" style="margin-top:10px">' : "");
    }
    // vista previa
    h += '<div class="kc-sec">' + T("Así se verá", "Preview") + '</div><div class="kc-pv"><div class="nt"><span class="ai"></span><div><small><span>KAI</span><span>' + T("ahora", "now") + '</span></small><b id="pv-t">' + esc((meet ? "📅 " : "") + (c.title || T("Título del aviso", "Notice title"))) + '</b><span id="pv-b">' +
      esc(meet ? (c.date ? cap(fdt(c.date + "T" + (c.time || "19:00"), { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })) : T("Día y hora de la reunión", "Meeting day and time")) : (c.body || T("El mensaje aparece aquí.", "The message shows here."))) + "</span></div></div></div>";
    h += '<p class="kc-cnt" id="kc-cnt"></p><p class="ka-msg" id="kc-msg"></p><button class="ka-btn ' + (meet ? "navy" : "tc") + ' wide kc-go" data-a="send">' + (meet ? T("Enviar invitación", "Send invitation") : c.when === "later" ? T("Programar aviso", "Schedule notice") : T("Enviar aviso", "Send notice")) + "</button>";
    return '<div class="kc">' + h + "</div>";
  }
  function doneHTML() {
    var c = A.cmp, meet = c.kind === "meeting";
    return '<div class="kc-done"><div class="ok">' + ti("check") + "</div><h1>" + (meet ? T("¡Invitación enviada!", "Invitation sent!") : c.when === "later" ? T("¡Aviso programado!", "Notice scheduled!") : T("¡Aviso enviado!", "Notice sent!")) + "</h1><p>" +
      (c.count ? T("Llegará a " + c.count + (c.count === 1 ? " persona." : " personas."), "It will reach " + c.count + (c.count === 1 ? " person." : " people.")) : "") + " " + (meet ? T("Usted verá aquí quién confirma.", "You'll see here who confirms.") : "") + '</p><a class="ka-btn navy wide" href="/app/team" data-a="cmpx">' + T("Volver a Equipo", "Back to Team") + "</a></div>";
  }
  function audJSON() {
    var c = C(), a = {};
    if (c.aud === "all") a.all = true;
    if (c.aud === "board") a.board = true;
    if (c.aud === "exec") a.exec = true;
    if (c.aud === "event" && c.event) a.event = c.event;
    if (c.people.length && (c.aud === "people" || c.kind === "meeting")) a.emails = c.people.map(function (p) { return p.email; });
    return a;
  }
  var cntT = null;
  function recount() {
    clearTimeout(cntT); cntT = setTimeout(async function () {
      var el = $("kc-cnt"); if (!el) return; var a = audJSON();
      if (!a.all && !a.board && !a.exec && !a.event && !(a.emails && a.emails.length)) { el.textContent = ""; return; }
      try { var r = await sb().rpc("staff_audience_count", { p_aud: a }); if (r.error) throw r.error; var t = r.data.total, pu = r.data.push; A.cmp.count = t;
        el.innerHTML = "<b>" + T("Llegará a " + t + (t === 1 ? " persona" : " personas"), "Reaches " + t + (t === 1 ? " person" : " people")) + "</b> · " + T(pu + " por notificación, " + (t - pu) + " por correo", pu + " by notification, " + (t - pu) + " by email");
      } catch (e) { el.textContent = ""; }
    }, 250);
  }
  function tplEvTitle(c) { var sl = c.aud === "event" && c.event ? c.event : c.tplEv; var e = (A.events || []).filter(function (x) { return x.slug === sl; })[0] || (A.events || [])[0]; return e ? evTitle(e) : ""; }
  function syncFields() {
    var c = C(), g = function (id) { var e = $(id); return e ? e.value : undefined; };
    ["t", "b", "d", "h", "m", "z", "at"].forEach(function (k) { var v = g("kc-" + k); if (v !== undefined) c[{ t: "title", b: "body", d: "date", h: "time", m: "minutes", z: "zoom", at: "at" }[k]] = v; });
    var ev = $("kc-ev"); if (ev) c.event = ev.value;
  }
  function wireCompose() {
    var root = $("kapp"); if (!root || !$("kc-t")) return;
    root.querySelectorAll(".kc-in").forEach(function (el) {
      el.addEventListener("input", function () {
        syncFields(); var c = C(), meet = c.kind === "meeting";
        var pt = $("pv-t"), pb = $("pv-b");
        if (pt) pt.textContent = (meet ? "📅 " : "") + (c.title || T("Título del aviso", "Notice title"));
        if (pb) pb.textContent = meet ? (c.date ? cap(fdt(c.date + "T" + (c.time || "19:00"), { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })) : T("Día y hora de la reunión", "Meeting day and time")) : (c.body || T("El mensaje aparece aquí.", "The message shows here."));
      });
    });
    var ev = $("kc-ev"); if (ev) ev.addEventListener("change", function () {
      syncFields(); var c = C();
      if (c.tpl === 1 && (!c.title || /^Recordatorio: /.test(c.title))) { c.title = "Recordatorio: " + tplEvTitle(c); paint(); return; }
      recount();
    });
    var tev = $("kc-tev"); if (tev) tev.addEventListener("change", function () {
      syncFields(); var c = C(), old = "Recordatorio: " + tplEvTitle(c); c.tplEv = tev.value;
      if (!c.title || c.title === old || /^Recordatorio: /.test(c.title)) c.title = "Recordatorio: " + tplEvTitle(c);
      paint();
    });
    var q = $("kc-q"), res = $("kc-res"), qt = null;
    if (q) q.addEventListener("input", function () {
      clearTimeout(qt); var v = q.value.trim(); if (v.length < 2) { res.innerHTML = ""; return; }
      qt = setTimeout(async function () {
        try { var r = await sb().rpc("staff_people", { p_q: v }); var L = (r.data || []).filter(function (p) { return !C().people.some(function (x) { return x.email === p.email; }); });
          var em = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && !L.some(function (p) { return p.email === v.toLowerCase(); }) ? [{ email: v.toLowerCase(), name: v.toLowerCase(), sub: T("Correo", "Email") }] : [];
          A.cmpRes = L.concat(em);
          res.innerHTML = A.cmpRes.map(function (p, i) { return '<button data-a="padd" data-i="' + i + '"><b>' + esc(p.name || p.email) + "</b><span>" + esc(p.sub || p.email) + "</span></button>"; }).join("") || '<p class="none">' + T("Sin resultados", "No results") + "</p>";
        } catch (e) { res.innerHTML = ""; }
      }, 220);
    });
    recount();
  }
  async function sendCompose(btn) {
    syncFields(); var c = C(), meet = c.kind === "meeting", m = $("kc-msg");
    function err(t) { m.textContent = t; m.className = "ka-msg err"; btn.disabled = false; }
    var a = audJSON();
    if (!a.all && !a.board && !a.exec && !a.event && !(a.emails && a.emails.length)) return err(T("Elija a quién va dirigido.", "Choose who it's for."));
    if (!String(c.title || "").trim()) return err(T("Escriba un título.", "Enter a title."));
    if (!meet && !String(c.body || "").trim()) return err(T("Escriba el mensaje.", "Write the message."));
    var p = { kind: c.kind, title: c.title.trim(), body: (c.body || "").trim(), audience: a };
    if (meet) {
      if (!c.date || !c.time) return err(T("Elija el día y la hora.", "Choose the day and time."));
      var st = new Date(c.date + "T" + c.time); if (isNaN(st) || st < new Date()) return err(T("La fecha ya pasó.", "That date has passed."));
      if (c.zoom && !/^https:\/\//i.test(c.zoom.trim())) return err(T("El enlace de Zoom debe empezar con https://", "The Zoom link must start with https://"));
      p.starts_at = st.toISOString(); p.minutes = +c.minutes || 60; p.zoom_url = (c.zoom || "").trim() || null; p.url = "/app/inbox";
    } else if (c.when === "later") {
      var at = new Date(c.at || ""); if (isNaN(at) || at < new Date()) return err(T("Elija una fecha y hora futuras.", "Choose a future date and time."));
      p.send_at = at.toISOString();
    }
    btn.disabled = true; m.className = "ka-msg"; m.textContent = T("Enviando…", "Sending…");
    try {
      var r = await sb().rpc("staff_notice_send", { p: p }); if (r.error) throw r.error;
      try { sb().functions.invoke("kai-push?kick=1", { body: {} }); } catch (x) {}
      c.done = true; paint(); loadSent();
    } catch (e) {
      var msg = String((e && e.message) || e);
      err(/no_recipients/.test(msg) ? T("No hay destinatarios con correo.", "No recipients with email.") : /forbidden/.test(msg) ? T("Su rol no permite enviar a ese grupo.", "Your role can't send to that group.") : /mfa/.test(msg) ? T("Verifique su código de dos pasos en Equipo.", "Verify your two-step code in Team.") : T("No se pudo enviar. Intente de nuevo.", "Couldn't send. Please try again."));
    }
  }

  /* ---------- Enviados (en Equipo) ---------- */
  async function loadSent() { try { var r = await sb().rpc("staff_notice_list", { p_limit: 12 }); if (!r.error) { A.sent = r.data || []; if (A.tab === "team") paint(); } } catch (e) {} }
  function sentHTML() {
    if (!A.sent) { loadSent(); A.sent = []; }
    if (!A.sent.length) return "";
    return '<h2 class="kt-h">' + T("Enviados", "Sent") + '</h2><div class="kt-list">' + A.sent.slice(0, 8).map(function (n) {
      var meet = n.kind === "meeting", sch = n.status === "scheduled", cx = n.status === "cancelled";
      var sub = cx ? T("Cancelado", "Cancelled") : sch ? T("Programado · ", "Scheduled · ") + fdt(n.send_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
        : meet ? fdt(n.starts_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) + " · " + T(n.yes + " de " + n.total + " asistirán", n.yes + " of " + n.total + " going")
        : T(n.total + " personas · " + n.read + " lo leyeron", n.total + " people · " + n.read + " read it");
      return '<div class="kt-row k-' + (meet ? "zoom" : "send") + '"><span class="ic">' + ti(meet ? "zoom" : "send") + '</span><span class="tx"><b>' + esc(n.title) + "</b><small>" + esc(sub) + "</small></span>" +
        ((sch || (meet && !cx && new Date(n.starts_at) > new Date())) ? '<button class="kt-x" data-a="ncancel" data-id="' + n.id + '">' + T("Cancelar", "Cancel") + "</button>" : "") + "</div>";
    }).join("") + "</div>";
  }

  function profileHTML() {
    var m = A.m;
    if (!m) return noMemberProfile();
    var st = state(m), cls = st === "active" ? "" : st === "expired" ? "exp" : "ina";
    var h = hero({ cls: "prof", title: esc(m.full_name), sub: esc(m.title || ""), side: avatar(m, "lg"),
      extra: '<div class="pchips"><span class="ka-pill ' + cls + '">' + (st === "active" ? T("Credencial activa", "Active credential") : st === "expired" ? T("Vencida", "Expired") : T("Inactiva", "Inactive")) + "</span><span>" + esc(m.credential_no || "") + "</span></div>" });
    function grp(title, rows) { return '<div class="ka-sec">' + title + '</div><dl class="ka-dl">' + rows.map(function (r) { return "<div><dt>" + svg(r[0]) + r[1] + "</dt><dd>" + r[2] + "</dd></div>"; }).join("") + "</dl>"; }
    h += grp(T("Membresía", "Membership"), [["card", T("Credencial", "Credential"), esc(m.credential_no || "—")], ["cal", T("Miembro desde", "Member since"), esc(fdate(m.member_since) || "—")], ["cal", T("Vence", "Expires"), esc(fdate(m.valid_through) || "—")]]);
    h += grp(T("Ministerio y contacto", "Ministry & contact"), [["home", T("Iglesia", "Church"), esc(m.church || "—")], ["pin", T("Ciudad", "City"), esc([m.city, m.state].filter(Boolean).join(", ") || "—")], ["bell", T("Teléfono", "Phone"), esc(m.phone ? (window.KPH ? KPH(m.phone) : m.phone) : "—")], ["user", T("Correo", "Email"), esc(m.email || "—")]]);
    var l = L_();
    h += '<div class="ka-sec">' + T("Idioma de la app", "App language") + '</div><div class="ka-seg" role="group" aria-label="Language"><button data-l="es" aria-pressed="' + (l === "es") + '">Español</button><button data-l="en" aria-pressed="' + (l === "en") + '">English</button></div>';
    return h + '<a class="ka-btn line wide" href="/membership" style="margin-top:16px">' + T("Pedir un cambio de datos", "Request a change") + "</a>" + outHTML();
  }
  function myName() { return String((A.me && A.me.name) || (A.user && A.user.user_metadata && (A.user.user_metadata.full_name || A.user.user_metadata.name)) || "").trim(); }
  function langHTML() {
    var l = L_();
    return '<div class="ka-sec">' + T("Idioma de la app", "App language") + '</div><div class="ka-seg" role="group" aria-label="Language"><button data-l="es" aria-pressed="' + (l === "es") + '">Español</button><button data-l="en" aria-pressed="' + (l === "en") + '">English</button></div>';
  }
  function stepsHTML() {
    var st = [[T("Solicitud", "Application"), T("Llene su solicitud de membresía.", "Fill out your membership application.")],
      [T("Conversación de bienvenida", "Welcome conversation"), T("Una plática con el Presidente y un miembro del Board.", "A talk with the President and a Board member.")],
      [T("Pago de membresía", "Membership payment"), T("Le enviamos las instrucciones por correo.", "We email you the instructions.")],
      [T("Su credencial", "Your credential"), T("Aparece aquí en la app, con su QR.", "It appears here in the app, with its QR.")]];
    return '<div class="ka-card ka-steps"><h3>' + T("Su membresía está en proceso", "Your membership is in progress") + "</h3><p>" +
      T("Su credencial se activa cuando se confirma el pago. Estos son los pasos:", "Your credential turns on once payment is confirmed. These are the steps:") + "</p><ol>" +
      st.map(function (x, i) { return '<li><i>' + (i + 1) + "</i><span><b>" + x[0] + "</b><small>" + x[1] + "</small></span></li>"; }).join("") + "</ol>" +
      '<p class="hl">' + T("¿Dudas? Llame a Ismael ", "Questions? Call Ismael ") + '<a href="tel:+19092759909">(909) 275-9909</a></p></div>';
  }
  function noMemberProfile() {
    var nm = myName(), em = (A.user && A.user.email) || "";
    var h = hero({ cls: "prof", title: esc(nm || T("Perfil", "Profile")), sub: esc(em), side: avatar({ full_name: nm || em }, "lg"),
      extra: '<div class="pchips"><span class="ka-pill ina">' + T("Membresía en proceso", "Membership in progress") + "</span>" +
        (A.roles.length ? "<span>" + A.roles.map(function (r) { return esc((ROLE_N[r] || [r, r])[L_() === "es" ? 0 : 1]); }).join(" · ") + "</span>" : "") + "</div>" });
    h += stepsHTML();
    h += '<div class="ka-sec">' + T("Mi cuenta", "My account") + '</div><dl class="ka-dl"><div><dt>' + svg("user") + T("Correo", "Email") + "</dt><dd>" + esc(em || "—") + "</dd></div>" +
      (A.roles.length ? "<div><dt>" + svg("team") + T("Equipo KAI", "KAI team") + "</dt><dd>" + A.roles.map(function (r) { return esc((ROLE_N[r] || [r, r])[L_() === "es" ? 0 : 1]); }).join(", ") + "</dd></div>" : "") + "</dl>";
    h += langHTML();
    return h + '<a class="ka-btn line wide" href="/membership" style="margin-top:16px">' + T("Ver o llenar mi solicitud", "View or fill out my application") + "</a>" + outHTML();
  }
  function outHTML() { return '<button class="ka-btn line wide" data-a="out" style="margin-top:14px;border-color:#d0c7b2;color:#5b6577">' + T("Cerrar sesión", "Sign out") + "</button>"; }

  function emptyHTML(ic, h, p) { return '<div class="ka-empty"><div class="ic">' + svg(ic) + "</div><h3>" + h + "</h3><p>" + p + "</p></div>"; }

  function navHTML(tab) {
    /* 5 botones iguales (decisión de Ismael, 22 dic 2026). El equipo cambia Perfil por Equipo; entra a su perfil con su foto en Inicio. */
    var items = [["home", "/app", "home", T("Inicio", "Home")], ["events", "/app/events", "cal", T("Eventos", "Events")], ["recursos", "/app/recursos", "grid", T("Recursos", "Resources")], ["inbox", "/app/inbox", "bell", T("Avisos", "Notices")]];
    items.push(A.roles.length || tab === "team" ? ["team", "/app/team", "team", T("Equipo", "Team")] : ["profile", "/app/profile", "user", T("Perfil", "Profile")]);
    if (tab === "help") tab = "home";
    return '<div class="ka-nav" role="navigation" aria-label="' + T("Menú de la app", "App menu") + '"><div class="in">' + items.map(function (x) {
      return '<a href="' + x[1] + '" class="' + (tab === x[0] ? "on" : "") + '"' + (tab === x[0] ? ' aria-current="page"' : "") + ">" + svg(x[2]) + x[3] +
        (x[0] === "inbox" && A.unread ? '<i class="ka-bdg">' + A.unread + "</i>" : "") + (x[0] === "team" && A.tcount ? '<i class="ka-bdg">' + A.tcount + "</i>" : "") + "</a>";
    }).join("") + "</div></div>";
  }

  /* Entrada al app: correo + código de 6 números (sin contraseña). "Entrar con contraseña" queda como opción. */
  function loginHTML() {
    var pw = A.lpw, code = !pw && A.lcode;
    return '<div class="ka-login"><img class="lg" src="images/logo.png" alt="Kingdom Alliance International"><h1>' + T("Bienvenido a KAI", "Welcome to KAI") + '</h1><p class="sub">' +
      (pw ? T("Entre con el correo y la contraseña de su Área de Miembros.", "Sign in with your Members Area email and password.")
        : code ? T("Le enviamos un código de 6 números a ", "We sent a 6-digit code to ") + "<b>" + esc(A.lemail || "") + "</b>. " + T("Escríbalo aquí.", "Enter it here.")
        : T("Escriba su correo y le enviaremos un código de 6 números para entrar.", "Enter your email and we'll send you a 6-digit code to sign in.")) + "</p>" +
      '<form id="ka-lf" novalidate>' +
      (code ? '<div class="ka-fld"><label for="ka-c">' + T("Código", "Code") + '</label><input id="ka-c" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]*" class="ka-code" required></div>'
        : '<div class="ka-fld"><label for="ka-e">' + T("Correo", "Email") + '</label><input id="ka-e" name="email" type="email" autocomplete="username" value="' + esc(A.lemail || "") + '" required></div>') +
      (pw ? '<div class="ka-fld"><label for="ka-p">' + T("Contraseña", "Password") + '</label><input id="ka-p" name="password" type="password" autocomplete="current-password" required></div>' : "") +
      '<button class="ka-btn gold wide" type="submit">' + (pw ? T("Entrar", "Sign in") : code ? T("Entrar", "Sign in") : T("Enviarme el código", "Send me the code")) + '</button><p class="ka-msg" id="ka-lm" role="status" aria-live="polite"></p></form>' +
      '<div class="ka-links">' +
      (code ? '<a href="#" data-lg="resend">' + T("Reenviar el código", "Resend the code") + '</a> · <a href="#" data-lg="other">' + T("Usar otro correo", "Use another email") + "</a><br><br>" : "") +
      (pw ? '<a href="#" data-lg="code">' + T("Entrar con un código por correo", "Sign in with an email code") + '</a> · <a href="/membership">' + T("¿Olvidó su contraseña?", "Forgot your password?") + "</a>"
        : '<a href="#" data-lg="pw">' + T("Entrar con contraseña", "Sign in with password") + "</a>") + "<br><br>" +
      T("¿Aún no es miembro? ", "Not a member yet? ") + '<a href="/join">' + T("Únase a KAI", "Join KAI") + "</a></div></div>";
  }
  function otpErr(e) {
    var c = ((e && e.code) || "") + " " + ((e && e.message) || "");
    if (/signup|not allowed|user not found|otp_disabled/i.test(c)) return T("Este correo todavía no tiene acceso al app. Su acceso llega por correo cuando se registra el pago de su membresía.", "This email doesn't have app access yet. Your access arrives by email once your membership payment is recorded.");
    if (/rate|seconds|too many/i.test(c)) return T("Espere un minuto antes de pedir otro código.", "Please wait a minute before requesting another code.");
    if (/expired|invalid|token/i.test(c)) return T("El código no es correcto o ya venció. Revise el último correo o pida uno nuevo.", "The code is wrong or expired. Check the latest email or request a new one.");
    return T("No se pudo entrar. Intente de nuevo.", "Couldn't sign in. Please try again.");
  }
  async function sendCode(em, msg) {
    var r = await sb().auth.signInWithOtp({ email: em, options: { shouldCreateUser: false } });
    if (r.error) { msg.textContent = otpErr(r.error); msg.className = "ka-msg err"; return false; }
    return true;
  }
  function wireLogin() {
    var f = $("ka-lf"); if (!f) return;
    document.querySelectorAll("[data-lg]").forEach(function (a) { a.onclick = async function (e) {
      e.preventDefault(); var k = a.dataset.lg, msg = $("ka-lm");
      if (k === "pw") { A.lpw = true; A.lcode = false; }
      else if (k === "code") { A.lpw = false; A.lcode = false; }
      else if (k === "other") { A.lcode = false; }
      else if (k === "resend") { if (await sendCode(A.lemail, msg)) { msg.textContent = T("Le enviamos un código nuevo.", "We sent you a new code."); msg.className = "ka-msg ok"; } return; }
      paint();
    }; });
    var ci = $("ka-c"); if (ci) { ci.focus(); ci.addEventListener("input", function () { var v = ci.value.replace(/\D/g, ""); if (v !== ci.value) ci.value = v; if (v.length === 6) f.requestSubmit(); }); }
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = $("ka-lm"), b = f.querySelector("[type=submit]");
      msg.className = "ka-msg";
      try {
        if (A.lpw) {
          var em = f.elements.email.value.trim(), pw = f.elements.password.value;
          if (!em || !pw) { msg.textContent = T("Escriba su correo y contraseña.", "Enter your email and password."); msg.className = "ka-msg err"; return; }
          b.disabled = true; msg.textContent = T("Entrando…", "Signing in…");
          var r = await sb().auth.signInWithPassword({ email: em, password: pw });
          if (r.error) {
            var code = (r.error.code || "") + " " + (r.error.message || "");
            msg.textContent = /invalid/i.test(code) ? T("El correo o la contraseña no coinciden.", "Email or password doesn't match.") : /confirm/i.test(code) ? T("Primero confirme su correo con el enlace que le enviamos.", "Please confirm your email first using the link we sent.") : T("No se pudo entrar. Intente de nuevo.", "Couldn't sign in. Please try again.");
            msg.className = "ka-msg err"; b.disabled = false; return;
          }
        } else if (A.lcode) {
          var tk = (f.elements.code.value || "").replace(/\D/g, "");
          if (tk.length < 6) { msg.textContent = T("Escriba los 6 números del código.", "Enter the 6-digit code."); msg.className = "ka-msg err"; return; }
          b.disabled = true; msg.textContent = T("Entrando…", "Signing in…");
          var v = await sb().auth.verifyOtp({ email: A.lemail, token: tk, type: "email" });
          if (v.error) { msg.textContent = otpErr(v.error); msg.className = "ka-msg err"; b.disabled = false; return; }
        } else {
          var em2 = f.elements.email.value.trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em2)) { msg.textContent = T("Escriba un correo válido.", "Enter a valid email."); msg.className = "ka-msg err"; return; }
          b.disabled = true; msg.textContent = T("Enviando…", "Sending…");
          if (!(await sendCode(em2, msg))) { b.disabled = false; return; }
          A.lemail = em2; A.lcode = true; paint(); return;
        }
        A.lcode = false; A.lpw = false; A.st = "load"; paint(); load();
      } catch (x) { msg.textContent = T("No se pudo entrar. Intente de nuevo.", "Couldn't sign in. Please try again."); msg.className = "ka-msg err"; b.disabled = false; }
    });
  }

  function sheet(w) {
    var old = $("ka-sheet"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "ka-sheet"; d.className = "ka-sheet";
    var t = w === "reunion" ? T("Nueva reunión", "New meeting") : T("Enviar aviso", "Send notice");
    d.innerHTML = '<div class="bg" data-x="1"></div><div class="pn" role="dialog" aria-modal="true" aria-label="' + t + '"><i class="gr"></i><h3>' + t + "</h3><p>" +
      T("Se activa en el siguiente paso, cuando instalemos las notificaciones en Supabase.", "This turns on in the next step, once notifications are installed in Supabase.") +
      '</p><button class="ka-btn navy wide" data-x="1">' + T("Entendido", "Got it") + "</button></div>";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target.dataset.x) d.remove(); });
  }
  function setBadge() {
    var n = (A.unread || 0) + ((A.cc && A.cc.unread) || 0);
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) {}
  }


  /* ---------- Equipo (solo con rol en el panel) ---------- */
  var ROLE_N = { admin: ["Administrador", "Administrator"], president: ["Presidente", "President"], membership: ["Membresía", "Membership"], treasury: ["Tesorería", "Treasury"], care: ["Cuidado pastoral", "Pastoral care"], credentials: ["Credenciales", "Credentials"] };
  function has() { for (var i = 0; i < arguments.length; i++) if (A.roles.indexOf(arguments[i]) >= 0) return true; return false; }
  var TI = {
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    zoom: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    pay: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    renew: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    chart: '<path d="M3 3v18h18M7 15l4-4 3 3 5-6"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    fu: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/><path d="M15 2l2 2 4-4" transform="translate(0 3)"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4.5"/>'
  };
  function ti(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + TI[k] + "</svg>"; }

  async function loadTeam() {
    var c = sb(); if (!c || !A.roles.length) return;
    A.team = A.team || { st: "load" };
    try {
      var me = await c.rpc("staff_me"); A.me = me.data || A.me;
      if (!A.me || A.me.aal !== "aal2") {
        var f = await c.auth.mfa.listFactors();
        var all = (f.data && f.data.all) || [], ok = all.filter(function (x) { return x.factor_type === "totp" && x.status === "verified"; })[0];
        A.team = { st: ok ? "mfa" : "enroll", fid: ok && ok.id };
      } else {
        var r = await c.rpc("staff_overview");
        if (r.error) throw r.error;
        A.team = { st: "ok", ov: r.data };
        xfLoad(true); xiLoad(true);
      }
    } catch (e) { A.team = { st: "err" }; }
    try { var cn = await c.rpc("staff_cc_count"); A.ccCount = (cn && !cn.error && cn.data) || 0; } catch (e) { A.ccCount = 0; }
    A.tcount = teamCount();
    if (!A.quiet) paint();
  }
  function teamCount() {
    var t = A.team; if (!t || t.st !== "ok") return 0;
    var o = t.ov, a = o.apps || {}, n = (o.my_tasks || []).length;
    if (has("president")) n += a.recommended || 0;
    if (has("treasury", "admin")) n += o.pay_claimed || 0;
    if (has("care")) n += o.care || 0;
    return n + (A.ccCount || 0) + (xfMine() ? A.fuCount || 0 : 0) + xiCount();
  }

  function teamHTML() {
    var t = A.team || { st: "load" };
    var name = (A.me && A.me.name) || first(A.m);
    var hoy = t.st === "ok" ? hoyHTML() : "";
    var h = hero({ cls: "team", eb: T("Equipo KAI", "KAI team"), title: (t.st === "ok" ? T("Hoy · ", "Today · ") : T("Hola, ", "Hello, ")) + esc(firstName(name)), sub: todayLong(),
      extra: t.st === "ok" ? teamHeroExtra() : '<div class="kt-roles">' + A.roles.map(function (r) { return esc((ROLE_N[r] || [r, r])[L_() === "es" ? 0 : 1]); }).join(" · ") + "</div>" });
    if (t.st === "load") return h + '<div class="ka-load"><div class="ka-sp"></div></div>';
    if (t.st === "err") return h + '<div class="ka-card"><h3>' + T("No pudimos cargar el equipo", "We couldn't load the team") + '</h3><p>' + T("Revise su internet e intente de nuevo.", "Check your internet and try again.") + '</p><button class="ka-btn navy" data-a="tretry">' + T("Intentar de nuevo", "Try again") + "</button></div>";
    if (t.st === "enroll") return h + '<div class="ka-card kt-lock"><div class="ic">' + ti("lock") + "</div><h3>" + T("Active la verificación en dos pasos", "Turn on two-step verification") + "</h3><p>" +
      T("Para proteger los datos de los pastores, el equipo entra con un código de su celular. Se configura una sola vez.", "To protect pastors' data, the team signs in with a code from their phone. You set it up once.") + '</p><a class="ka-btn gold wide" href="/staff">' + T("Configurar ahora", "Set it up now") + "</a></div>";
    if (t.st === "mfa") return h + '<div class="ka-card kt-lock"><div class="ic">' + ti("lock") + "</div><h3>" + T("Verificación en dos pasos", "Two-step verification") + "</h3><p>" +
      T("Abra su app de códigos (Google Authenticator u otra) y escriba el código de 6 dígitos de KAI.", "Open your authenticator app (Google Authenticator or another) and enter KAI's 6-digit code.") +
      '</p><form id="kt-mfa" novalidate><input class="kt-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="' + T("Código", "Code") + '"><button class="ka-btn gold wide" type="submit">' + T("Verificar", "Verify") + '</button><p class="ka-msg" id="kt-mm" role="status"></p></form></div>';

    h += teamGridHTML() + '<div class="xh">' + hoy + "</div>" + sentHTML();
    return h;
  }
  function taskT(t) {
    if (L_() === "es") return t;
    return String(t).replace(/^Imprimir y enviar la credencial/, "Print and mail credential").replace(/^Llamar a (.+) para darle la bienvenida y enviarle las instrucciones de pago$/, "Call $1 to welcome them and send the payment instructions").replace(/^Llamar a (.+) para comunicarle la decisión$/, "Call $1 to share the decision");
  }
  function ago(s) {
    var d = (Date.now() - new Date(s).getTime()) / 864e5;
    if (d < 1) return T("Hoy", "Today"); if (d < 2) return T("Ayer", "Yesterday");
    return T("Hace " + Math.floor(d) + " días", Math.floor(d) + " days ago");
  }
  function wireTeam() {
    var f = $("kt-mfa"); if (!f) return;
    var inp = f.querySelector(".kt-code");
    f.addEventListener("submit", async function (e) {
      e.preventDefault(); var code = inp.value.replace(/\D/g, ""), m = $("kt-mm");
      if (code.length !== 6) { m.textContent = T("Escriba los 6 dígitos.", "Enter all 6 digits."); m.className = "ka-msg err"; return; }
      var b = f.querySelector("button"); b.disabled = true;
      try {
        var r = await sb().auth.mfa.challengeAndVerify({ factorId: A.team.fid, code: code });
        if (r.error) throw r.error;
        A.team = { st: "load" }; paint(); loadTeam();
      } catch (x) { m.textContent = T("Código incorrecto o vencido. Pruebe con el código nuevo.", "Wrong or expired code. Try the new one."); m.className = "ka-msg err"; b.disabled = false; inp.select(); }
    });
  }

  /* ---------- Seguimiento después de los eventos (pantallas propias del app) ---------- */
  var XF_CP = [
    { k: "guerra", n: "Alan y María Guerra", en: "Alan & María Guerra", s: "Guerra", e: ["alan@kaie44.org", "mariag@kaie44.org"] },
    { k: "ramirez", n: "José Luis y Sylvia Ramírez", en: "José Luis & Sylvia Ramírez", s: "Ramírez", e: ["joseluis@kaie44.org", "sylvia@kaie44.org"] },
    { k: "uribe", n: "Ismael y María Uribe", en: "Ismael & María Uribe", s: "Uribe", e: ["ismael@kaie44.org", "mariau@kaie44.org"] },
    { k: "ballon", n: "Andy y Laura Ballon", en: "Andy & Laura Ballon", s: "Ballon", e: ["andy@kaie44.org", "sweetlady_619@icloud.com"] }
  ];
  var XF_CAT = {
    unpaid: ["Aplicaron y falta su pago", "Applied, payment pending", "Ayúdeles a completar su pago.", "Help them complete their payment."],
    guest: ["Vinieron y no han aplicado", "Attended, not yet applied", "Agradezca su visita e invíteles a ser miembros.", "Thank them for coming and invite them to join."],
    paid: ["Ya aplicaron y pagaron", "Applied and paid", "Solo una llamada de bienvenida.", "Just a welcome call."],
    noshow: ["Se registraron y no llegaron", "Registered, did not attend", "Dígales que les extrañamos e invíteles al próximo evento.", "Tell them we missed them; invite them to the next event."]
  };
  var XF_ST = { pending: ["Por contactar", "To contact", "p"], contacted: ["Contactado", "Contacted", "c"], interested: ["Interesado", "Interested", "i"], later: ["Ahora no, después", "Not now, later", "l"], will_apply: ["Va a aplicar", "Will apply", "w"], declined: ["No le interesa", "Not interested", "d"], applied: ["Aplicó", "Applied", "a"], noanswer: ["No contestó", "No answer", "n"] };
  var XF_OUT = [["interested", "Interesado", "Interested"], ["will_apply", "Va a llenar la aplicación", "Will fill out the application"], ["later", "Ahora no, después", "Not now, later"], ["declined", "No le interesa", "Not interested"], ["noanswer", "No contestó / dejé mensaje", "No answer / left message"]];
  var XF_KIND = { call: ["Llamada", "Call"], text: ["Texto", "Text"], email: ["Correo", "Email"], visit: ["En persona", "In person"], note: ["Nota", "Note"] };
  var XFI = {
    call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    sms: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4.5"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    box: '<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4"/>'
  };
  function xfi(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + XFI[k] + "</svg>"; }
  function xfPlus(d, m) { var x = new Date(); if (m) x.setMonth(x.getMonth() + m); if (d) x.setDate(x.getDate() + d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  function xfToday() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function xfD(iso, o) { try { return new Date(iso).toLocaleString(L_() === "es" ? "es-MX" : "en-US", Object.assign({ timeZone: "America/Los_Angeles" }, o)); } catch (e) { return ""; } }
  function xfDay(iso) { return xfD(iso, { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/(\d+)\/(\d+)\/(\d+)/, L_() === "es" ? "$3-$2-$1" : "$3-$1-$2"); }
  function xfCal(iso, g) { return '<span class="xf-cal' + (g ? " g" : "") + '"><small>' + esc(xfD(iso, { month: "short" }).replace(".", "").toUpperCase()) + "</small><b>" + esc(xfD(iso, { day: "numeric" })) + "</b></span>"; }
  function xfTel(p) { return String(p || "").replace(/[^\d+]/g, ""); }
  function xfMine() { var me = String((A.user && A.user.email) || (A.me && A.me.email) || "").toLowerCase(); return XF_CP.filter(function (c) { return c.e.indexOf(me) >= 0; })[0] || null; }
  function xfCN(k) { var c = XF_CP.filter(function (z) { return z.k === k; })[0]; return c ? T(c.n, c.en) : ""; }
  function xfBoss() { return has("president", "admin"); }
  function xfStage(i) {
    if (i.cat === "paid") return "app";
    if (i.callback_on && String(i.callback_on).slice(0, 10) <= xfToday()) return "pend";
    if ((i.notes || []).some(function (n) { return n.kind !== "assign" && n.status !== "noanswer"; }) || /^(contacted|interested|later|declined)$/.test(i.status)) return "done";
    if (i.cat === "unpaid") return "pend";
    return i.status === "applied" ? "app" : "pend";
  }
  function xfFirst(i) { var t = null; (i.notes || []).forEach(function (n) { if (n.kind !== "assign" && n.status !== "noanswer") { var d = new Date(n.at).getTime(); if (t === null || d < t) t = d; } }); return t; }
  function xfEv(e) {
    var start = new Date(e.starts_at).getTime(), dl = start + 48 * 3600e3, now = Date.now();
    var F = (e.list || []).map(function (i) { return { i: i, st: xfStage(i), first: xfFirst(i), owner: i.owner, need: i.cat !== "paid", apps: !!(i.apps && i.apps.length), paid: i.cat === "paid", intr: i.status === "interested" || i.status === "will_apply" || !!(i.apps && i.apps.length) }; });
    var c = function (f) { return F.filter(f).length; };
    var pend = c(function (f) { return f.st === "pend"; }), done = c(function (f) { return f.st === "done"; }), apps = c(function (f) { return f.apps; });
    var last = F.reduce(function (m, f) { return f.first && f.first > m ? f.first : m; }, start);
    var complete = F.length > 0 && pend === 0;
    var archived = e.fu_state === "closed" || (e.fu_state !== "open" && complete && now - last > 3 * 864e5);
    var days = Math.round((Date.parse(xfDay(new Date(now).toISOString())) - Date.parse(xfDay(e.starts_at))) / 864e5);
    return { e: e, F: F, start: start, dl: dl, pend: pend, done: done, tot: pend + done, apps: apps, complete: complete, last: last, archived: archived, status: complete ? "ok" : now < dl ? "in" : days > 30 ? "late30" : "late", days: days };
  }
  function xfStats(E, from, to) {
    var now = Date.now(), F = [];
    E.forEach(function (x) { if (x.start >= from && x.start < to) x.F.forEach(function (f) { F.push({ f: f, x: x }); }); });
    var meas = F.filter(function (o) { return o.f.need && (o.f.first || now > o.x.dl); }), ontime = meas.filter(function (o) { return o.f.first && o.f.first <= o.x.dl; });
    var firsts = F.filter(function (o) { return o.f.first; }), cont = firsts.length, capp = firsts.filter(function (o) { return o.f.apps; }).length;
    var cp = {}; XF_CP.forEach(function (k) { var m = meas.filter(function (o) { return o.f.owner === k.k; }); cp[k.k] = { t: m.length, ok: m.filter(function (o) { return o.f.first && o.f.first <= o.x.dl; }).length }; });
    return { n: F.length, meas: meas.length, ontime: ontime.length, rate: meas.length ? Math.round(100 * ontime.length / meas.length) : null,
      avg: cont ? Math.round(firsts.reduce(function (s, o) { return s + (o.f.first - o.x.start); }, 0) / cont / 3600e3) : null,
      cont: cont, capp: capp, cpaid: firsts.filter(function (o) { return o.f.paid; }).length, conv: cont ? Math.round(100 * capp / cont) : null,
      intr: F.filter(function (o) { return o.f.intr; }).length, will: F.filter(function (o) { return o.f.i.status === "will_apply" || o.f.apps; }).length, apps: F.filter(function (o) { return o.f.apps; }).length, paid: F.filter(function (o) { return o.f.paid; }).length, cp: cp };
  }
  function xfRange(p) {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth(), now = Date.now();
    if (p === "month") { var a = new Date(y, m, 1).getTime(); return [a, now + 1, new Date(y, m - 1, 1).getTime(), a]; }
    if (p === "year") { var b = new Date(y, 0, 1).getTime(); return [b, now + 1, new Date(y - 1, 0, 1).getTime(), new Date(y - 1, m, d.getDate()).getTime()]; }
    return [now - 90 * 864e5, now + 1, now - 180 * 864e5, now - 90 * 864e5];
  }
  function xfName(e) { var t = L_() === "en" ? (e.title_en || e.title) : (e.title || e.title_en), p = String(t || "").split(/\s+[-–·]\s+/); return { n: p[0], rest: p.slice(1).join(" · "), full: t }; }
  function xfCity(e) { var a = String(e.address || "").split(","), c = a.length >= 3 ? a[a.length - 2].trim() : (e.venue || ""), t = String(e.title || "") + " " + String(e.title_en || ""); return c && t.toLowerCase().indexOf(c.toLowerCase()) >= 0 ? "" : c; }
  function xfAgo(d) { return d <= 0 ? T("hoy", "today") : d === 1 ? T("ayer", "yesterday") : T("hace " + d + " días", d + " days ago"); }
  async function xfLoad(force) {
    var c = sb(); if (!c) return;
    if (!force && A.fu && A.fu.data && Date.now() - A.fu.at < 60e3) return;
    if (A.fu && A.fu.busy) return;
    A.fu = Object.assign(A.fu || {}, { busy: 1 });
    try { var r = await c.rpc("staff_followup_board"); if (r.error) throw r.error; A.fu = { at: Date.now(), data: r.data || [] }; }
    catch (e) { A.fu = { at: Date.now(), err: 1, data: (A.fu && A.fu.data) || null }; }
    A.fuCount = xfCount(); A.tcount = teamCount(); if (!A.quiet) paint();
  }
  function xfOpen() { return ((A.fu && A.fu.data) || []).map(xfEv).filter(function (x) { return x.F.length && !x.archived; }); }
  function xfCount() { var mine = xfMine(), o = xfOpen(); return o.reduce(function (s, x) { return s + x.F.filter(function (f) { return f.st === "pend" && (mine ? f.owner === mine.k : true); }).length; }, 0); }
  function xfEvId() { var m = location.pathname.match(/^\/app\/team\/seguimiento\/([0-9a-f-]{20,})/i); return m ? m[1] : ""; }
  function xfFind(key, evId) { var out = null; ((A.fu && A.fu.data) || []).forEach(function (e) { if (evId && e.id !== evId) return; (e.list || []).forEach(function (i) { if (i.key === key) out = { e: e, i: i }; }); }); return out; }
  function xfSms(e, i, first) {
    var en = String(i.lang || "").slice(0, 2) === "en", ev = en ? (e.title_en || e.title) : (e.title || e.title_en), nm = myName();
    var hi = (en ? "Hi " : "Hola ") + (first || "") + ", " + (nm ? (en ? "this is " + nm + " from KAI" : "le saluda " + nm + " de KAI") : (en ? "this is the KAI team" : "le saluda el equipo de KAI")) + ". ";
    if (i.cat === "unpaid") return hi + (en ? "Thank you for submitting your membership application! I'm reaching out to help you complete your payment. Do you have a moment to talk? Blessings!" : "¡Gracias por llenar su aplicación de membresía! Le escribo para ayudarle a completar su pago. ¿Tiene un momento para hablar? ¡Bendiciones!");
    if (i.cat === "noshow") return hi + (en ? "We missed you at " + ev + ". We hope to see you at our next event. Blessings!" : "Le extrañamos en " + ev + ". Esperamos verle en nuestro próximo evento. ¡Bendiciones!");
    return hi + (en ? "Thank you for joining us at " + ev + ". It was a blessing to have you! If you'd like to be part of Kingdom Alliance International, you can apply here: https://kaie44.org/apply Blessings!" : "Gracias por acompañarnos en " + ev + ". ¡Fue una bendición tenerle! Si desea ser parte de Kingdom Alliance International, puede aplicar aquí: https://kaie44.org/apply ¡Bendiciones!");
  }
  function xfPeople(i) { return (i.people || []).filter(function (p) { return !p.minor; }); }
  // Si alguien escribió su teléfono en el campo del correo, se trata como teléfono (Llamar / Texto), no como correo
  function xfIsPh(v) { v = String(v || ""); return v.indexOf("@") < 0 && v.replace(/\D/g, "").length >= 7; }
  function xfPhones(i) { var out = [], seen = {}, ppl = xfPeople(i); [{ phone: i.phone }].concat(ppl, xfIsPh(i.email) ? [{ phone: i.email }] : [], ppl.filter(function (p) { return xfIsPh(p.email); }).map(function (p) { return { phone: p.email, name: p.name, first: p.first }; })).forEach(function (p) { var t = xfTel(p.phone); if (t && !seen[t]) { seen[t] = 1; var who = ppl.filter(function (z) { return xfTel(z.phone) === t; })[0] || ppl[0] || {}; out.push({ t: t, show: p.phone, first: who.first || String(who.name || "").split(" ")[0] }); } }); return out; }
  function xfCard(x, i, showEv) {
    var e = x.e || x, ppl = xfPeople(i), names = ppl.map(function (p) { return p.name; }).join(T(" y ", " & ")) || i.church || "—";
    var st = xfStage(i), s = XF_ST[i.status] || XF_ST.pending, ph = xfPhones(i)[0];
    var tries = (i.notes || []).filter(function (n) { return n.status === "noanswer"; }).length, cb = i.callback_on ? String(i.callback_on).slice(0, 10) : "";
    var meta = [];
    if (st !== "pend") meta.push('<b class="s-' + s[2] + '">' + T(s[0], s[1]) + "</b>");
    if (cb) meta.push(cb <= xfToday() ? '<b class="s-n">' + (i.status === "will_apply" && !(i.apps || []).length ? T("Prometió aplicar · darle seguimiento", "Promised to apply · follow up") : T("Volver a llamar hoy", "Call back today")) + "</b>" : T("Volver a llamar el ", "Call back ") + esc(xfD(cb + "T12:00:00", { day: "numeric", month: "short" })));
    else if (tries && st === "pend") meta.push('<b class="s-n">' + tries + T(tries === 1 ? " intento sin respuesta" : " intentos sin respuesta", tries === 1 ? " try, no answer" : " tries, no answer") + "</b>");
    if (!showEv && A.fuF !== "mine" && i.cat !== "paid") meta.push(i.owner ? T("Le toca a ", "Assigned to ") + esc(XF_CP.filter(function (c) { return c.k === i.owner; }).map(function (c) { return c.s; })[0] || "") : '<b class="s-n">' + T("Sin asignar", "Unassigned") + "</b>");
    return '<div class="xf-c c-' + i.cat + '" data-xk="' + esc(i.key) + '" data-xe="' + esc(e.id) + '"><button class="xf-h" data-xopen="1"><span class="tx"><b>' + esc(names) + "</b><small>" + esc([i.church, String(i.city || "").replace(/,\s*[A-Z]{2}$/, "")].filter(Boolean).join(" · ")) + "</small>" + (meta.length ? "<em>" + meta.join(" · ") + "</em>" : "") + '</span><span class="ch">' + ti("chev") + "</span></button>" +
      (ph ? '<a class="xf-call" href="tel:' + esc(ph.t) + '" aria-label="' + T("Llamar", "Call") + '">' + xfi("call") + "</a>" : "") + "</div>";
  }
  function xfHead(back, backT) { return '<div class="kn-top"><a href="' + back + '" class="bk">' + svg("back") + backT + "</a></div>"; }
  function fuHTML() {
    var id = xfEvId();
    if (!A.fu || (!A.fu.data && !A.fu.err)) { xfLoad(); return xfHead(id ? "/app/team/seguimiento" : "/app/team", id ? T("Seguimiento", "Follow-ups") : T("Equipo", "Team")) + '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    if (!A.fu.data) return xfHead("/app/team", T("Equipo", "Team")) + '<div class="ka-card"><h3>' + T("No pudimos cargar el seguimiento", "We couldn't load the follow-ups") + "</h3><p>" + T("Revise su internet e intente de nuevo.", "Check your internet and try again.") + '</p><button class="ka-btn navy" data-a="xfretry">' + T("Intentar de nuevo", "Try again") + "</button></div>";
    if (Date.now() - A.fu.at > 60e3) setTimeout(function () { xfLoad(true); }, 0);
    return id ? xfEventHTML(id) : xfBoardHTML();
  }
  function xfBoardHTML() {
    var mine = xfMine(), boss = xfBoss(), E = (A.fu.data || []).map(xfEv).filter(function (x) { return x.F.length; });
    var open = E.filter(function (x) { return !x.archived; }), arch = E.filter(function (x) { return x.archived; });
    open.sort(function (a, b) { return (a.complete - b.complete) || (b.start - a.start); });
    var tabs = []; if (mine) tabs.push(["mine", T("Mis llamadas", "My calls")]); tabs.push(["events", T("Eventos", "Events")]); if (boss) tabs.push(["stats", T("Indicadores", "Indicators")]);
    var tab = A.fuTab && tabs.some(function (t) { return t[0] === A.fuTab; }) ? A.fuTab : tabs[0][0];
    var h = xfHead("/app/team", T("Equipo", "Team")) + '<div class="kc-h"><span class="ic nv">' + xfi("call") + "</span><div><h1>" + T("Seguimiento", "Follow-ups") + "</h1><p>" + T("Llame a cada familia dentro de las 48 horas del evento.", "Call every family within 48 hours of the event.") + "</p></div></div>";
    h += '<div class="ka-seg xf-seg">' + tabs.map(function (t) { var n = t[0] === "mine" ? xfCount() : t[0] === "events" ? open.filter(function (x) { return !x.complete; }).length : 0; return '<button data-a="xftab" data-v="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + (n ? ' <i class="kt-n">' + n + "</i>" : "") + "</button>"; }).join("") + "</div>";
    if (tab === "mine") {
      var P = [], D = [];
      open.forEach(function (x) { x.F.forEach(function (f) { if (f.owner === mine.k) (f.st === "pend" ? P : f.st === "done" ? D : []).push({ x: x, i: f.i }); }); });
      var R = xfRange("90"), S = xfStats(E, R[0], R[1]), my = S.cp[mine.k], pc = my.t ? Math.round(100 * my.ok / my.t) : null;
      h += '<div class="xf-line"><div><b class="' + (P.length ? "r" : "g") + '">' + P.length + "</b>" + T("por llamar", "to call") + "</div><div><b>" + D.length + "</b>" + T("contactados", "contacted") + '</div><div><b class="' + (pc == null ? "" : pc >= 90 ? "g" : pc >= 60 ? "y" : "r") + '">' + (pc == null ? "—" : pc + "%") + "</b>" + T("a tiempo", "on time") + "</div></div>";
      if (!P.length) h += '<div class="kt-none">' + ti("check") + T("No tiene llamadas pendientes. ¡Gracias!", "You have no pending calls. Thank you!") + "</div>";
      var byEv = {}; P.forEach(function (o) { (byEv[o.x.e.id] = byEv[o.x.e.id] || { x: o.x, L: [] }).L.push(o.i); });
      Object.keys(byEv).forEach(function (k) {
        var g = byEv[k], x = g.x, nm = xfName(x.e), late = Date.now() > x.dl, hrs = Math.round(Math.abs(x.dl - Date.now()) / 3600e3);
        h += '<a class="xf-evh" href="/app/team/seguimiento/' + x.e.id + '">' + xfCal(x.e.starts_at) + '<span class="tx"><b>' + esc(nm.n) + "</b><small>" + esc([nm.rest, xfCity(x.e)].filter(Boolean).join(" · ")) + ' · <span class="' + (late ? "r" : "y") + '">' + (late ? T("atrasado", "overdue") : T("faltan " + hrs + " h", hrs + " h left")) + '</span></small></span><span class="ch">' + ti("chev") + "</span></a>";
        h += '<div class="xf-list">' + g.L.map(function (i) { return xfCard(x, i, true); }).join("") + "</div>";
      });
      var LT = D.filter(function (o) { return o.i.callback_on && String(o.i.callback_on).slice(0, 10) > xfToday(); }).sort(function (a, b) { return String(a.i.callback_on).localeCompare(String(b.i.callback_on)); });
      if (LT.length) h += '<div class="xf-sec"><i style="background:#c9a23a"></i>' + T("Llamar más adelante · ", "Call later · ") + LT.length + '</div><div class="xf-list">' + LT.map(function (o) { return xfCard(o.x, o.i, true); }).join("") + "</div>";
      if (D.length) h += '<details class="xf-dn"><summary>' + T("Ya contactados · ", "Contacted · ") + D.length + '<em>▾</em></summary><div class="xf-list">' + D.map(function (o) { return xfCard(o.x, o.i, true); }).join("") + "</div></details>";
      return h;
    }
    if (tab === "events") {
      var ST = { ok: ["g", T("Completo", "Complete")], "in": ["y", T("Dentro de 48 h", "Within 48 h")], late: ["r", T("Atrasado", "Overdue")], late30: ["rr", T("Atrasado · 30+ días", "Overdue · 30+ days")] };
      var sum = function (k) { return open.reduce(function (s, x) { return s + x[k]; }, 0); };
      h += '<div class="xf-sum"><div><b class="r">' + sum("pend") + "</b><span>" + T("Por contactar", "To contact") + '</span></div><div><b class="g">' + sum("done") + "</b><span>" + T("Contactados", "Contacted") + '</span></div><div><b class="y">' + sum("apps") + "</b><span>" + T("Aplicaron", "Applied") + "</span></div></div>";
      h += open.length ? '<div class="xf-evs">' + open.map(function (x) {
        var nm = xfName(x.e), pc = x.tot ? Math.round(100 * x.done / x.tot) : 100, s = ST[x.status], left = Math.max(1, Math.ceil((x.last + 3 * 864e5 - Date.now()) / 864e5));
        return '<a class="xf-ev" href="/app/team/seguimiento/' + x.e.id + '"><div class="t">' + xfCal(x.e.starts_at) + '<span class="tx"><b>' + esc(nm.n) + "</b><small>" + esc([nm.rest, xfCity(x.e)].filter(Boolean).join(" · ")) + " · " + xfAgo(x.days) + '</small></span><span class="ch">' + ti("chev") + "</span></div>" +
          '<div class="xf-bar"><i style="width:' + pc + "%" + (x.complete ? ";background:#1f9d5c" : "") + '"></i></div>' +
          '<div class="m"><span>' + x.done + T(" de ", " of ") + x.tot + T(" contactados", " contacted") + "</span>" + (x.pend ? '<span class="r">' + x.pend + T(" por contactar", " to contact") + "</span>" : "") + "<span>" + x.apps + T(" aplicaron", " applied") + '</span></div><div class="f"><i class="xf-p ' + s[0] + '">' + s[1] + "</i>" +
          (x.complete ? (x.e.fu_state === "open" ? "" : "<small>" + T(left === 1 ? "Se archiva mañana" : "Se archiva en " + left + " días", left === 1 ? "Archives tomorrow" : "Archives in " + left + " days") + "</small>") + '<button data-a="xfclose" data-id="' + x.e.id + '">' + T("Cerrar ahora", "Close now") + "</button>" : x.status === "late30" ? '<button data-a="xfclose" data-id="' + x.e.id + '">' + T("Cerrar", "Close") + "</button>" : "") + "</div></a>";
      }).join("") + "</div>" : emptyHTML("cal", T("Todo al día", "All caught up"), T("Cuando termine un evento, aparece aquí con su lista de llamadas.", "When an event ends, it shows up here with its call list."));
      if (arch.length) h += '<details class="xf-dn"><summary>' + xfi("box") + T("Terminados · ", "Finished · ") + arch.length + '<em>▾</em></summary><div class="xf-evs">' + arch.sort(function (a, b) { return b.start - a.start; }).map(function (x) {
        var nm = xfName(x.e);
        return '<div class="xf-ev g"><a class="t" href="/app/team/seguimiento/' + x.e.id + '">' + xfCal(x.e.starts_at, 1) + '<span class="tx"><b>' + esc(nm.n) + "</b><small>" + x.done + T(" de ", " of ") + x.tot + T(" contactados · ", " contacted · ") + x.apps + T(" aplicaron", " applied") + '</small></span><span class="ch">' + ti("chev") + '</span></a><div class="f"><button data-a="xfreopen" data-id="' + x.e.id + '">' + T("Reabrir", "Reopen") + "</button></div></div>";
      }).join("") + "</div></details>";
      return h;
    }
    var per = A.fuPer || "90", Rg = xfRange(per), S2 = xfStats(E, Rg[0], Rg[1]), P2 = xfStats(E, Rg[2], Rg[3]);
    var was = function (a, b, u) { return a == null || b == null ? "" : '<small class="tr">' + T("Antes ", "Before ") + a + u + " → " + T("ahora ", "now ") + b + u + "</small>"; };
    var lateN = open.reduce(function (s, x) { return s + (Date.now() > x.dl ? x.pend : 0); }, 0);
    var C = 2 * Math.PI * 30, L0 = S2.rate == null ? 0 : C * S2.rate / 100;
    h += '<div class="ka-seg xf-per">' + [["month", T("Este mes", "This month")], ["90", T("90 días", "90 days")], ["year", String(new Date().getFullYear())]].map(function (p) { return '<button data-a="xfper" data-v="' + p[0] + '" aria-pressed="' + (per === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div>";
    h += '<div class="xf-kpi"><div class="k k1"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" fill="none" stroke="#ece6d6" stroke-width="8"/><circle cx="36" cy="36" r="30" fill="none" stroke="' + (S2.rate >= 90 ? "#1f9d5c" : "#c9a23a") + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + L0.toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle">' + (S2.rate == null ? "—" : S2.rate + "%") + "</text></svg><div><small>" + T("LLAMADOS EN 48 HORAS", "CALLED IN 48 HOURS") + "</small><b>" + S2.ontime + T(" de ", " of ") + S2.meas + T(" familias", " families") + '</b><small class="tr">' + T("Meta: 90%", "Goal: 90%") + "</small>" + was(P2.rate, S2.rate, "%") + "</div></div>" +
      '<div class="k"><small>' + T("PRIMERA LLAMADA", "FIRST CALL") + '</small><b class="big nv">' + (S2.avg == null ? "—" : S2.avg + " h") + '</b><small class="tr">' + T("promedio después del evento", "average after the event") + "</small>" + was(P2.avg, S2.avg, " h") + "</div>" +
      '<div class="k"><small>' + T("ATRASADOS", "OVERDUE") + '</small><b class="big r">' + lateN + '</b><small class="tr">' + T("sin llamar después de 48 h", "not called after 48 h") + "</small></div>" +
      '<div class="k"><small>' + T("DE LLAMADA A APLICACIÓN", "CALL TO APPLICATION") + '</small><b class="big g">' + (S2.conv == null ? "—" : S2.conv + "%") + '</b><small class="tr">' + S2.capp + T(" de ", " of ") + S2.cont + T(" aplicaron", " applied") + "</small></div></div>";
    var fmax = Math.max(1, S2.n);
    h += '<div class="ka-card xf-fun"><small class="lb">' + T("DEL EVENTO A LA MEMBRESÍA", "FROM EVENT TO MEMBERSHIP") + "</small>" + [[T("Por llamar", "To call"), S2.n, "#0b1f4b"], [T("Contactados", "Contacted"), S2.cont, "#0b1f4b"], [T("Interesados", "Interested"), S2.intr, "#2e4a86"], [T("Van a aplicar", "Will apply"), S2.will, "#2e4a86"], [T("Aplicaron", "Applied"), S2.apps, "#c9a23a"], [T("Pagaron", "Paid"), S2.paid, "#1f9d5c"]].map(function (f) { return '<div class="r"><span>' + f[0] + '</span><i><em style="width:' + Math.max(2, Math.round(100 * f[1] / fmax)) + "%;background:" + f[2] + '"></em></i><b>' + f[1] + "</b></div>"; }).join("") + "</div>";
    h += '<div class="ka-card xf-fun"><small class="lb">' + T("LLAMADOS EN 48 HORAS POR MATRIMONIO", "CALLED IN 48 HOURS BY COUPLE") + "</small>" + XF_CP.map(function (c) { var v = S2.cp[c.k], pc = v.t ? Math.round(100 * v.ok / v.t) : null; return '<div class="r"><span>' + esc(c.s) + '</span><i class="goal"><em style="width:' + (pc || 0) + "%;background:" + (pc == null ? "transparent" : pc >= 90 ? "#1f9d5c" : pc >= 60 ? "#c9a23a" : "#c0392b") + '"></em></i><b>' + (pc == null ? "—" : pc + "%") + "</b></div>"; }).join("") + '<small class="tr">' + T("La rayita es la meta de 90%", "The mark is the 90% goal") + "</small></div>";
    return h;
  }
  function xfEventHTML(id) {
    var e = (A.fu.data || []).filter(function (z) { return z.id === id; })[0];
    var h = xfHead("/app/team/seguimiento", T("Seguimiento", "Follow-ups"));
    if (!e) return h + emptyHTML("cal", T("No encontramos este evento", "We couldn't find this event"), T("Puede que ya no tenga seguimiento.", "It may no longer have follow-ups."));
    var x = xfEv(e), nm = xfName(e), mine = xfMine(), L = e.list || [], act = L.filter(function (i) { return i.cat !== "paid"; });
    var nMine = mine ? act.filter(function (i) { return i.owner === mine.k; }).length : 0, nUn = act.filter(function (i) { return !i.owner; }).length;
    if (!A.fuF || A.fuFev !== id) { A.fuF = nMine ? "mine" : "all"; A.fuS = "pend"; A.fuFev = id; }
    var F = A.fuF, Sg = A.fuS || "pend";
    var who = function (i) { return F === "mine" ? mine && i.owner === mine.k : F === "none" ? !i.owner && i.cat !== "paid" : true; };
    var scope = L.filter(who), sc = function (s) { return scope.filter(function (i) { return xfStage(i) === s; }).length; };
    var left = x.dl - Date.now(), hrs = Math.round(Math.abs(left) / 3600e3);
    var dlT = left > 0 ? T("Meta 48 h · faltan " + hrs + " h", "48-h goal · " + hrs + " h left") : x.complete ? T("Todas las familias contactadas", "Every family contacted") : T("Meta 48 h · venció ", "48-h goal · overdue ") + (hrs < 24 ? T("hace " + Math.max(1, hrs) + " h", Math.max(1, hrs) + " h ago") : T("hace " + Math.round(hrs / 24) + " días", Math.round(hrs / 24) + " days ago"));
    h += '<div class="xf-eh">' + xfCal(e.starts_at) + '<div class="tx"><h1>' + esc(nm.n) + "</h1><p>" + esc([nm.rest, e.venue].filter(Boolean).join(" · ")) + '</p><p class="dl ' + (x.complete ? "g" : left < 0 ? "r" : "y") + '">' + dlT + "</p></div></div>";
    h += '<div class="ka-seg xf-seg">' + [["pend", sc("pend"), T("Por contactar", "To contact")], ["done", sc("done"), T("Contactados", "Contacted")], ["app", sc("app"), T("Aplicaron", "Applied")]].map(function (t) { return '<button data-a="xfs" data-v="' + t[0] + '" aria-pressed="' + (Sg === t[0]) + '">' + t[2] + ' <i class="xf-cn">' + t[1] + "</i></button>"; }).join("") + "</div>";
    h += '<div class="xf-tabs">' + [["mine", T("Mis llamadas", "My calls")], ["all", T("Todos", "Everyone")], ["none", T("Sin asignar", "Unassigned") + (nUn ? " · " + nUn : "")]].filter(function (f) { return f[0] !== "mine" || mine; }).map(function (f) { return '<button data-a="xff" data-v="' + f[0] + '" aria-pressed="' + (F === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>";
    if (nUn && F === "none") h += '<button class="xf-lnk" data-a="xfsplit">' + (A.fuSplit === id ? T("¿Repartir " + nUn + " entre los 4 matrimonios? Toque otra vez para confirmar", "Split " + nUn + " among the 4 couples? Tap again to confirm") : T("Repartir entre los 4 matrimonios →", "Split among the 4 couples →")) + "</button>";
    var show = function (i) { return who(i) && (Sg === "all" || xfStage(i) === Sg); }, any = 0;
    ["unpaid", "guest", "paid", "noshow"].forEach(function (c) {
      var it = L.filter(function (i) { return i.cat === c && show(i); }); if (!it.length) return; any = 1;
      h += '<div class="xf-sec c-' + c + '"><i></i>' + T(XF_CAT[c][0], XF_CAT[c][1]) + " · " + it.length + '</div><div class="xf-list">' + it.map(function (i) { return xfCard(x, i, false); }).join("") + "</div>";
    });
    if (!any) h += '<div class="kt-none">' + ti("check") + (Sg === "pend" ? T("Ya se contactó a todas las familias de esta lista.", "Every family in this list has been contacted.") : T("No hay familias en esta lista.", "No families in this list.")) + "</div>";
    return h;
  }
  /* Hoja para anotar la llamada (se abre desde la tarjeta) */
  function xfSheet(key, evId) {
    var f = xfFind(key, evId); if (!f) return;
    var e = f.e, i = f.i, ppl = xfPeople(i), names = ppl.map(function (p) { return p.name; }).join(T(" y ", " & ")) || i.church || "—";
    var emails = [], se = {}; [i.email].concat(ppl.map(function (p) { return p.email; })).forEach(function (m) { m = String(m || "").trim(); if (m && m.indexOf("@") > 0 && !se[m.toLowerCase()]) { se[m.toLowerCase()] = 1; emails.push(m); } });
    var old = $("xf-sh"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "xf-sh"; d.className = "ka-sheet xf-sh";
    var hist = (i.notes || []).slice().reverse().map(function (n) {
      if (n.kind === "assign") { var ab = String(n.note || "").split(">"); return '<li class="re"><time>' + esc(xfD(n.at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })) + "</time>" + (ab[1] ? T("Reasignada de ", "Reassigned from ") + "<b>" + esc(xfCN(ab[0]) || ab[0]) + "</b>" + T(" a ", " to ") + "<b>" + esc(xfCN(ab[1]) || ab[1]) + "</b>" : T("Se quitó a ", "Removed from ") + "<b>" + esc(xfCN(ab[0]) || ab[0]) + "</b>") + " · " + esc(n.by || "") + "</li>"; }
      var s = n.status && XF_ST[n.status]; return "<li><time>" + esc(xfD(n.at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })) + "</time><b>" + esc(n.by || "") + "</b> · " + T((XF_KIND[n.kind] || XF_KIND.note)[0], (XF_KIND[n.kind] || XF_KIND.note)[1]) + (s ? ' <em class="xf-s s-' + s[2] + '">' + T(s[0], s[1]) + "</em>" : "") + (n.note ? "<p>" + esc(n.note) + "</p>" : "") + "</li>";
    }).join("");
    var paid = i.cat === "paid";
    d.innerHTML = '<div class="bg" data-x="1"></div><div class="pn" role="dialog" aria-modal="true"><i class="gr"></i><button class="xf-x" data-x="1" aria-label="' + T("Cerrar", "Close") + '">' + xfi("x") + "</button>" +
      '<div class="xf-shh c-' + i.cat + '"><small>' + T(XF_CAT[i.cat][0], XF_CAT[i.cat][1]) + "</small><h3>" + esc(names) + "</h3><p>" + esc([i.church, i.city].filter(Boolean).join(" · ")) + "</p></div>" +
      '<div class="xf-ctl">' + xfPhones(i).map(function (p) { return '<a class="call" href="tel:' + esc(p.t) + '">' + xfi("call") + "<span>" + esc(window.KPH ? KPH(p.show) : p.show) + '</span></a><a href="sms:' + esc(p.t) + "?&body=" + encodeURIComponent(xfSms(e, i, p.first)) + '">' + xfi("sms") + "<span>" + T("Texto listo", "Ready text") + "</span></a>"; }).join("") + emails.map(function (m) { return '<a class="em" href="mailto:' + esc(m) + '">' + xfi("mail") + "<span>" + esc(m) + "</span></a>"; }).join("") + "</div>" +
      (paid ? '<p class="xf-tip">' + T("Ya aplicaron y pagaron. Solo una llamada de bienvenida.", "They already applied and paid. Just a welcome call.") + "</p>" :
      '<small class="xf-lb">' + T("¿Cómo le contactó?", "How did you reach them?") + '</small><div class="xf-chipsel sm" id="xf-kind">' + ["call", "text", "email", "visit"].map(function (k, j) { return '<button type="button" data-v="' + k + '" aria-pressed="' + (j === 0) + '">' + T(XF_KIND[k][0], XF_KIND[k][1]) + "</button>"; }).join("") + "</div>" +
      '<textarea id="xf-note" class="xf-in" rows="2" placeholder="' + T("¿Qué le dijeron? (opcional)", "What did they say? (optional)") + '"></textarea>' +
      '<label class="xf-cbl">' + xfi("cal") + "<span>" + T("Volver a llamar el (opcional)", "Call back on (optional)") + '</span><input type="date" id="xf-cb" min="' + xfToday() + '"></label>' +
      '<label class="xf-ndl"><input type="checkbox" id="xf-nd"> ' + T("Compartió una petición de oración o una necesidad", "They shared a prayer request or a need") + "</label>" +
      '<div id="xf-ndb" hidden><div class="xf-chipsel sm" id="xf-ndk"><button type="button" data-v="prayer" aria-pressed="true">' + T("Petición de oración", "Prayer request") + '</button><button type="button" data-v="care" aria-pressed="false">' + T("Necesidad (confidencial)", "Need (confidential)") + '</button></div><textarea id="xf-ndt" class="xf-in" rows="2" placeholder="' + T("Se manda a Concierge para que el equipo le dé seguimiento.", "It goes to Concierge so the team can follow up.") + '"></textarea></div>' +
      '<small class="xf-lb">' + T("Resultado · toque uno para guardar", "Outcome · tap one to save") + '</small><div class="xf-out">' + XF_OUT.map(function (o) { return '<button type="button" class="o-' + o[0] + '" data-st="' + o[0] + '">' + T(o[1], o[2]) + "</button>"; }).join("") + '</div><div id="xf-lat" hidden><small class="xf-lb">' + T("¿Cuándo le volvemos a llamar?", "When should we call again?") + '</small><div class="xf-lch">' + [1, 2, 3].map(function (n) { var dd = xfPlus(0, n); return '<button type="button" data-cb="' + dd + '" aria-pressed="' + (n === 1) + '"><b>' + n + T(n === 1 ? " mes" : " meses", n === 1 ? " month" : " months") + "</b><small>" + esc(xfD(dd + "T12:00:00", { day: "numeric", month: "short" })) + '</small></button>'; }).join("") + '<button type="button" data-cb="other" aria-pressed="false"><b>' + T("Otra", "Other") + "</b><small>" + T("fecha", "date") + '</small></button></div><button type="button" class="ka-btn gold wide" id="xf-latgo">' + T("Guardar", "Save") + '</button></div><button type="button" class="xf-only" data-st="">' + T("Solo guardar el comentario", "Just save the note") + "</button>" +
      (!(i.apps || []).length && i.cat !== "noshow" ? '<details class="xf-lk"><summary>' + T("¿Ya aplicó con otro correo?", "Applied with another email?") + '</summary><p>' + T("Escriba su número de aplicación (por ejemplo 2026-0021). Así cuenta como «Aplicaron».", "Enter their application number (for example 2026-0021). Then it counts as “Applied”.") + '</p><div class="xf-2"><input id="xf-lkno" class="xf-in" inputmode="numeric" placeholder="2026-0021"><button type="button" class="ka-btn navy" id="xf-lkgo">' + T("Ligar", "Link") + "</button></div></details>" : "") +
      '<div class="xf-ow"><small class="xf-lb">' + T("Le toca a", "Assigned to") + '</small><select id="xf-own"><option value="">' + T("Sin asignar", "Unassigned") + "</option>" + XF_CP.map(function (c) { return '<option value="' + c.k + '"' + (i.owner === c.k ? " selected" : "") + ">" + esc(T(c.n, c.en)) + "</option>"; }).join("") + '</select><div id="xf-owc" hidden></div></div>') +
      (hist ? '<small class="xf-lb">' + T("Historial", "History") + '</small><ul class="xf-hi">' + hist + "</ul>" : "") + "</div>";
    document.body.appendChild(d);
    var kind = "call", ndk = "prayer";
    function pick(box, cb) { var b = $(box); if (b) b.addEventListener("click", function (ev) { var t = ev.target.closest("button"); if (!t) return; b.querySelectorAll("button").forEach(function (z) { z.setAttribute("aria-pressed", String(z === t)); }); cb(t.dataset.v); }); }
    pick("xf-kind", function (v) { kind = v; }); pick("xf-ndk", function (v) { ndk = v; });
    var nd = $("xf-nd"); if (nd) nd.onchange = function () { $("xf-ndb").hidden = !nd.checked; if (nd.checked) $("xf-ndt").focus(); };
    var own = $("xf-own");
    if (own) own.onchange = function () {
      var nv = own.value, prev = i.owner || "";
      function save() { own.disabled = true; sb().rpc("staff_followup_set", { p_event: e.id, p_key: i.key, p_owner: nv || null, p_status: null, p_clear_owner: !nv }).then(function (r) { if (r.error) throw r.error; xfToast(nv ? T("Asignado a ", "Assigned to ") + xfCN(nv) : T("Sin asignar", "Unassigned")); xfClose(); xfLoad(true); }).catch(function () { own.disabled = false; own.value = prev; xfToast(T("No se pudo guardar. Intente de nuevo.", "Couldn't save. Try again."), 1); }); }
      if (!prev) { save(); return; }
      var c = $("xf-owc"); own.value = prev;
      c.innerHTML = '<div class="xf-ra"><div><small>' + T("Responsable actual", "Current owner") + "</small><b>" + esc(xfCN(prev)) + '</b></div><i>→</i><div class="to"><small>' + T("Nuevo responsable", "New owner") + "</small><b>" + (nv ? esc(xfCN(nv)) : T("Sin asignar", "Unassigned")) + "</b></div></div><p>" + T("El cambio queda en el historial con su nombre, la fecha y la hora.", "The change is recorded in the history with your name, date and time.") + '</p><div class="xf-2"><button type="button" class="ka-btn line" data-c="0">' + T("Cancelar", "Cancel") + '</button><button type="button" class="ka-btn gold" data-c="1">' + T("Confirmar", "Confirm") + "</button></div>";
      c.hidden = false;
      c.onclick = function (ev) { var b = ev.target.closest("[data-c]"); if (!b) return; c.hidden = true; if (b.dataset.c === "1") { own.value = nv; save(); } };
    };
    d.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-x]")) { xfClose(); return; }
      var lc = ev.target.closest("[data-cb]");
      if (lc) { d.querySelectorAll("[data-cb]").forEach(function (z) { z.setAttribute("aria-pressed", String(z === lc)); }); if (lc.dataset.cb === "other") { var di = $("xf-cb"); di.focus(); try { di.showPicker(); } catch (z) {} } return; }
      if (ev.target.closest("#xf-latgo")) { var on = d.querySelector("[data-cb][aria-pressed=true]"), v = on && on.dataset.cb === "other" ? $("xf-cb").value : on && on.dataset.cb; if (!v) { xfToast(T("Escoja la fecha en «Volver a llamar el».", "Pick the date in “Call back on”."), 1); $("xf-cb").focus(); return; } var lb = d.querySelector(".o-later"); lb.dataset.go = 1; lb.dataset.cbv = v; lb.click(); return; }
      if (ev.target.closest("#xf-lkgo")) {
        var no = ($("xf-lkno").value || "").trim(), gb = ev.target.closest("#xf-lkgo");
        if (!/^\d{4}-\d{3,4}$/.test(no)) { xfToast(T("Escriba el número como 2026-0021.", "Enter the number like 2026-0021."), 1); return; }
        gb.disabled = true;
        sb().rpc("staff_followup_link", { p_event: e.id, p_key: i.key, p_app_no: no }).then(function (r) { if (r.error) throw r.error; xfToast(T("Ligada: ", "Linked: ") + ((r.data && r.data.app_no) || no) + (r.data && r.data.name ? " · " + r.data.name : "")); xfClose(); xfLoad(true); })
          .catch(function (er) { gb.disabled = false; xfToast(/not_found/.test(String(er && er.message)) ? T("No encontramos esa aplicación.", "We couldn't find that application.") : T("No se pudo ligar. Intente de nuevo.", "Couldn't link. Try again."), 1); });
        return;
      }
      var bt = ev.target.closest("[data-st]"); if (!bt || !d.contains(bt)) return;
      if (bt.dataset.st === "later" && !bt.dataset.go) { $("xf-lat").hidden = false; d.querySelectorAll(".xf-out button").forEach(function (z) { z.classList.toggle("sel", z === bt); }); $("xf-lat").scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
      var txt = ($("xf-note").value || "").trim(), res = bt.dataset.st || null, cb = $("xf-cb").value || null, ndt = nd && nd.checked ? ($("xf-ndt").value || "").trim() : "";
      if (res === "later" && bt.dataset.cbv) cb = bt.dataset.cbv;
      if (res === "will_apply" && !cb) cb = xfPlus(7);
      if (!txt && !res) { xfToast(T("Escriba un comentario o toque un resultado.", "Write a note or tap an outcome."), 1); $("xf-note").focus(); return; }
      if (nd && nd.checked && ndt.length < 5) { xfToast(T("Escriba la petición o necesidad que compartió.", "Write the request or need they shared."), 1); $("xf-ndt").focus(); return; }
      d.querySelectorAll("[data-st]").forEach(function (z) { z.disabled = true; }); bt.classList.add("busy");
      (ndt ? sb().rpc("staff_followup_need", { p_event: e.id, p_key: i.key, p_kind: ndk, p_body: ndt }).then(function (r) { if (r.error) throw r.error; }) : Promise.resolve())
        .then(function () { return sb().rpc("staff_followup_note", { p_event: e.id, p_key: i.key, p_kind: kind, p_note: txt || null, p_status: res, p_callback: cb }); })
        .then(function (r) { if (r.error) throw r.error; xfToast(res === "noanswer" ? T("Anotado. Sigue en «Por contactar».", "Saved. It stays in “To contact”.") : res === "will_apply" ? T("Guardado · le recordamos en 7 días", "Saved · we'll remind you in 7 days") : res === "later" ? T("Guardado · regresa el ", "Saved · back on ") + xfD(cb + "T12:00:00", { day: "numeric", month: "short" }) : ndt ? T("Guardado y enviado a Concierge", "Saved and sent to Concierge") : T("Guardado · pasó a «Contactados»", "Saved · moved to “Contacted”")); xfClose(); xfLoad(true); })
        .catch(function () { d.querySelectorAll("[data-st]").forEach(function (z) { z.disabled = false; }); bt.classList.remove("busy"); xfToast(T("No se pudo guardar. Intente de nuevo.", "Couldn't save. Try again."), 1); });
    });
  }
  function xfClose() { var d = $("xf-sh"); if (d) { d.classList.add("out"); setTimeout(function () { d.remove(); }, 220); } }
  function xfToast(t, bad) { var o = $("xf-toast"); if (o) o.remove(); var d = document.createElement("div"); d.id = "xf-toast"; d.className = "xf-toast" + (bad ? " bad" : ""); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.classList.add("out"); setTimeout(function () { d.remove(); }, 300); }, 2600); }
  async function xfClick(k, a) {
    if (k === "xftab") { A.fuTab = a.dataset.v; paint(); return true; }
    if (k === "xfper") { A.fuPer = a.dataset.v; paint(); return true; }
    if (k === "xff") { A.fuF = a.dataset.v; paint(); return true; }
    if (k === "xfs") { A.fuS = a.dataset.v; paint(); return true; }
    if (k === "xfretry") { A.fu = null; paint(); return true; }
    if (k === "xfclose" || k === "xfreopen") {
      if (k === "xfclose" && !a.dataset.armed) { a.dataset.armed = 1; a.textContent = T("¿Seguro? Cerrar", "Sure? Close"); return true; }
      a.disabled = true;
      try { var r = await sb().rpc("staff_followup_close", { p_event: a.dataset.id, p_state: k === "xfclose" ? "closed" : "open" }); if (r.error) throw r.error; xfToast(k === "xfclose" ? T("Seguimiento cerrado", "Follow-up closed") : T("Seguimiento reabierto", "Follow-up reopened")); await xfLoad(true); }
      catch (x) { a.disabled = false; xfToast(T("No se pudo guardar. Intente de nuevo.", "Couldn't save. Try again."), 1); }
      return true;
    }
    if (k === "xfsplit") {
      var id = xfEvId(), e = (A.fu.data || []).filter(function (z) { return z.id === id; })[0]; if (!e) return true;
      if (A.fuSplit !== id) { A.fuSplit = id; paint(); return true; }
      A.fuSplit = null; a.disabled = true;
      var act = (e.list || []).filter(function (i) { return i.cat !== "paid"; }), todo = act.filter(function (i) { return !i.owner; }), ld = {};
      XF_CP.forEach(function (c) { ld[c.k] = act.filter(function (i) { return i.owner === c.k; }).length; });
      var plan = todo.map(function (i) { var kk = XF_CP.slice().sort(function (p, q) { return ld[p.k] - ld[q.k]; })[0].k; ld[kk]++; return [i.key, kk]; });
      try { for (var j = 0; j < plan.length; j++) { var r2 = await sb().rpc("staff_followup_set", { p_event: id, p_key: plan[j][0], p_owner: plan[j][1], p_status: null, p_clear_owner: false }); if (r2.error) throw r2.error; } xfToast(T("Repartido entre los 4 matrimonios", "Split among the 4 couples")); }
      catch (x) { xfToast(T("No se pudo repartir. Intente de nuevo.", "Couldn't split. Try again."), 1); }
      await xfLoad(true); return true;
    }
    if (k === "xfopen") { xfSheet(a.dataset.k, a.dataset.e); return true; }
    return false;
  }
  document.addEventListener("click", function (e) {
    var root = $("kapp"); if (!root || !root.contains(e.target)) return;
    var b = e.target.closest("[data-xopen]"); if (!b) return;
    var c = b.closest(".xf-c"); if (!c) return;
    e.preventDefault(); xfSheet(c.dataset.xk, c.dataset.xe);
  });

  /* ---------- Hoy · lo que le toca a esta persona + Entrevistas (pantallas propias del app) ---------- */
  var XI_TZ = "America/Los_Angeles";
  var XII = {
    iv: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    gavel: '<path d="M14 4l6 6M11 7l6 6M4 20l7-7M9 9l6 6"/>',
    cred: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 10h4M14 14h3"/><circle cx="9" cy="11" r="2"/>',
    ev: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    zoom: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    mobile: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  };
  function xii(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (XII[k] || TI[k] || "") + "</svg>"; }
  function xiMe() { return String((A.me && A.me.email) || (A.user && A.user.email) || "").toLowerCase(); }
  function xiBoss() { return has("admin", "president", "membership"); }
  function xiIso(date, hour) {
    if (!date) return null; var hh = String(hour == null || hour === "" ? 10 : hour), hm = hh.indexOf(":") > 0 ? hh : ("0" + hh).slice(-2) + ":00";
    var g = new Date(date + "T" + hm + ":00Z"), off = (new Date(g.toLocaleString("en-US", { timeZone: XI_TZ })) - new Date(g.toLocaleString("en-US", { timeZone: "UTC" }))) / 60000;
    return new Date(g.getTime() - off * 60000).toISOString();
  }
  function xiReq(r) { return r && r.date ? xiIso(r.date, r.time) : null; }
  function xiWhen(iso, noTime) {
    if (!iso) return ""; var en = L_() === "en", wd = xfD(iso, { weekday: "short" }).replace(/\./g, ""), dd = xfD(iso, { day: "numeric" }), mm = xfD(iso, { month: "short" }).replace(/\./g, "");
    var h = xfD(iso, { hour: "numeric", minute: "2-digit" }).replace(/\s?a\.?\s?m\.?/i, en ? " AM" : " a.m.").replace(/\s?p\.?\s?m\.?/i, en ? " PM" : " p.m.");
    wd = wd.charAt(0).toUpperCase() + wd.slice(1);
    return (en ? wd + ", " + mm + " " + dd : wd + " " + dd + " " + mm) + (noTime ? "" : " · " + h);
  }
  function xiName(x) {
    var L = x.apps || [];
    if (L.length > 1) { var l0 = L[0].name.trim().split(/\s+/).slice(1).join(" "), l1 = L[1].name.trim().split(/\s+/).slice(1).join(" "); return l0.toLowerCase() === l1.toLowerCase() ? L.map(function (a) { return a.first || a.name.split(" ")[0]; }).join(T(" y ", " & ")) + " " + l0 : L.map(function (a) { return a.name; }).join(T(" y ", " & ")); }
    return L[0] ? L[0].name : "";
  }
  function xiMode(m) { return { zoom: "Zoom", person: T("En persona", "In person"), phone: T("Por teléfono", "By phone") }[m] || ""; }
  function xiFirst(x) { return x.starts_at || xiReq((x.req || [])[0]) || ""; }
  function xiList() { return (A.iv && A.iv.data) || []; }
  function xiMyPend() { var me = xiMe(); return xiList().filter(function (x) { return x.status !== "done" && (x.people || []).some(function (p) { return p.email === me && p.ans === "pending"; }); }); }
  function xiUnassigned() { return xiList().filter(function (x) { return x.status === "unassigned"; }); }
  function xiCount() { return xiMyPend().length + (xiBoss() ? xiUnassigned().length : 0); }
  async function xiLoad(force) {
    var c = sb(); if (!c) return;
    if (!force && A.iv && A.iv.data && Date.now() - A.iv.at < 60e3) return;
    if (A.iv && A.iv.busy) return;
    A.iv = Object.assign(A.iv || {}, { busy: 1 });
    try {
      var r = await Promise.all([c.rpc("staff_iv_list"), c.rpc("staff_zoom_get"), A.iv.team ? { data: A.iv.team } : c.rpc("staff_team")]);
      if (r[0].error) throw r[0].error;
      A.iv = { at: Date.now(), data: r[0].data || [], zoom: (r[1] && !r[1].error && r[1].data) || { all: {} }, team: (r[2] && r[2].data) || [] };
    } catch (e) { A.iv = { at: Date.now(), err: 1, data: (A.iv && A.iv.data) || null, zoom: (A.iv && A.iv.zoom) || { all: {} }, team: (A.iv && A.iv.team) || [] }; }
    A.tcount = teamCount(); if (!A.quiet) paint();
  }
  function xiWeb(href) { return /^\/staff/.test(href); }

  /* Hoy: la portada de la pestaña Equipo */
  function hoyHTML() {
    var o = (A.team && A.team.ov) || {}, apps = o.apps || {}, me = xiMe(), now = Date.now(), D = 864e5;
    var urg = [], info = [], wk = [];
    function row(ic, title, sub, href, btn, hot) {
      var web = xiWeb(href);
      return '<a class="xh-r' + (hot ? " hot" : "") + '" href="' + esc(href) + '"' + (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : "") + '><span class="ic">' + xii(ic) + '</span><span class="tx"><b>' + title + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + '</span><span class="go">' + btn + (web ? ' <i class="xh-w">' + xii("ext") + "</i>" : "") + "</span></a>";
    }
    var IV = xiList();
    // Entrevistas donde me asignaron y falta mi respuesta (se responde aquí mismo)
    IV.forEach(function (x) {
      var p = (x.people || []).filter(function (q) { return q.email === me; })[0];
      if (x.status !== "done" && p && p.ans === "pending") urg.push('<div class="xh-r hot xh-ans"><span class="ic">' + xii("iv") + '</span><span class="tx"><b>' + T("Confirme si puede: entrevista con ", "Confirm if you can: interview with ") + esc(xiName(x)) + "</b><small>" + esc(xiWhen(x.starts_at)) + " · " + esc(xiMode(x.mode)) + '</small><span class="xh-yn"><button data-a="xiyes" data-id="' + esc(x.id) + '">' + T("Sí puedo", "I can") + '</button><button class="no" data-a="xino" data-id="' + esc(x.id) + '">' + T("No puedo", "I can't") + "</button></span></span></div>");
    });
    // Mis entrevistas confirmadas en los próximos 7 días
    IV.forEach(function (x) {
      var p = (x.people || []).filter(function (q) { return q.email === me && q.ans === "yes"; })[0], t = x.starts_at ? new Date(x.starts_at).getTime() : 0;
      if (x.status === "done" || !p || t < now - 3 * 3600e3 || t > now + 7 * D) return;
      var zoomNow = x.mode === "zoom" && x.link && t - now < 3 * 3600e3;
      info.push(row("iv", T("Su entrevista: ", "Your interview: ") + esc(xiName(x)), esc(xiWhen(x.starts_at)) + " · " + esc(xiMode(x.mode)) + (x.status !== "confirmed" ? " · " + T("falta que confirmen", "waiting for others") : ""), zoomNow ? x.link : "/app/team/entrevista/" + ((x.apps || [])[0] || {}).id, zoomNow ? T("Entrar al Zoom", "Join Zoom") : T("Hacer la entrevista", "Do the interview")));
    });
    // Entrevistas sin asignar (quien asigna), agrupadas por día pedido
    if (xiBoss()) {
      var byDay = {};
      xiUnassigned().forEach(function (x) { var iso = xiReq((x.req || [])[0]), k = iso ? iso.slice(0, 10) : "zz"; (byDay[k] = byDay[k] || []).push({ x: x, iso: iso }); });
      Object.keys(byDay).sort().forEach(function (k) {
        var L = byDay[k], iso = L[0].iso, t = iso ? new Date(iso).getTime() : 0, n = L.length;
        var title = !iso ? n + T(n === 1 ? " entrevista sin fecha" : " entrevistas sin fecha", n === 1 ? " interview with no date" : " interviews with no date") : t < now ? n + T(n === 1 ? " sin asignar · ya pasó la fecha que pidió" : " sin asignar · ya pasó la fecha que pidieron", " unassigned · requested date has passed") : n + T(n === 1 ? " entrevista sin asignar · " : " entrevistas sin asignar · ", n === 1 ? " unassigned interview · " : " unassigned interviews · ") + esc(xiWhen(iso, 1));
        var sub = L.map(function (q) { return esc(xiName(q.x)) + (q.iso ? " " + esc(xiWhen(q.iso).split(" · ")[1]) : ""); }).join(" · ");
        var hot = !iso || t < now + 3 * D;
        (hot ? urg : wk).push(row("iv", title, sub, "/app/team/entrevistas?t=unassigned", T("Asignar", "Assign"), hot));
      });
    }
    // Mis llamadas de seguimiento (las de mi matrimonio)
    var mine = xfMine();
    if (mine) xfOpen().forEach(function (x) {
      var n = x.F.filter(function (f) { return f.st === "pend" && f.owner === mine.k; }).length; if (!n) return;
      var late = now > x.dl, h = Math.max(1, Math.round(Math.abs(x.dl - now) / 3600e3)), nm = xfName(x.e);
      var t = n + T(n === 1 ? " llamada suya" : " llamadas suyas", n === 1 ? " call of yours" : " calls of yours") + (late ? T(n === 1 ? " atrasada" : " atrasadas", " overdue") : T(" por hacer", " to make")) + " · " + esc(nm.n);
      (late ? urg : wk).push(row("fu", t, esc([nm.rest, xfCity(x.e)].filter(Boolean).join(" · ")) + " · " + (late ? T("pasaron las 48 horas", "past 48 hours") : T("faltan " + h + " horas para la meta", h + " hours left")), "/app/team/seguimiento/" + x.e.id, T("Llamar", "Call"), late));
    });
    // Por rol
    if (has("president") && apps.recommended) urg.push(row("gavel", apps.recommended + T(apps.recommended === 1 ? " aplicación espera su decisión" : " aplicaciones esperan su decisión", apps.recommended === 1 ? " application awaits your decision" : " applications await your decision"), "", "/staff/inbox", T("Revisar", "Review"), 1));
    if (has("admin", "treasury") && o.pay_claimed) urg.push(row("pay", o.pay_claimed + T(o.pay_claimed === 1 ? " dice que ya pagó por Zelle" : " dicen que ya pagaron por Zelle", o.pay_claimed === 1 ? " says they paid by Zelle" : " say they paid by Zelle"), T("Verifique en el banco y registre el pago", "Check the bank and record the payment"), "/staff/members/pay", T("Verificar", "Verify"), 1));
    if (has("admin", "treasury") && o.pay_pending) wk.push(row("pay", o.pay_pending + T(o.pay_pending === 1 ? " aprobado aún no paga" : " aprobados aún no pagan", " approved, not yet paid"), "", "/staff/members/pay", T("Ver", "View")));
    if (has("admin", "membership", "president", "care") && apps["new"]) wk.push(row("doc", apps["new"] + T(apps["new"] === 1 ? " aplicación nueva" : " aplicaciones nuevas", apps["new"] === 1 ? " new application" : " new applications"), T("Recién llegadas", "Just arrived"), "/staff/apps/new", T("Ver", "View")));
    if (has("care") && o.care) wk.push(row("heart", o.care + T(o.care === 1 ? " pastor necesita atención" : " pastores necesitan atención", o.care === 1 ? " pastor needs attention" : " pastors need attention"), "", "/staff/care", T("Ver", "View")));
    // Mis tareas (credenciales agrupadas)
    var TK = o.my_tasks || [], pr = TK.filter(function (x) { return /^Imprimir y enviar la credencial /.test(x.title); }), other = TK.filter(function (x) { return pr.indexOf(x) < 0; });
    var tasks = (pr.length ? row("cred", pr.length + T(pr.length === 1 ? " credencial por imprimir y enviar" : " credenciales por imprimir y enviar", pr.length === 1 ? " credential to print and mail" : " credentials to print and mail"), esc(pr.map(function (x) { return x.title.split(" ").pop(); }).join(", ")) + " · " + T("la más vieja: ", "oldest: ") + esc(ago(pr.reduce(function (a, b) { return a.created_at < b.created_at ? a : b; }).created_at).toLowerCase()), "/staff/members/print", T("Lista", "List")) : "") +
      other.map(function (x) { var href = x.application_id ? "/staff/app/" + x.application_id : x.member_kid ? "/staff/member/" + x.member_kid : ""; return '<div class="xh-r kt-task"><span class="ic">' + xii("doc") + '</span><a class="tx" ' + (href ? 'href="' + esc(href) + '"' : "") + "><b>" + esc(taskT(x.title)) + "</b><small>" + esc(ago(x.created_at)) + (href ? ' · ' + T("panel web", "web panel") + " ↗" : "") + '</small></a><button class="xh-ok" data-a="tdone" data-id="' + x.id + '">' + T("Hecho", "Done") + "</button></div>"; }).join("");
    A.hoyN = { u: urg.length, i: info.length, w: wk.length, t: TK.length };
    var sec = function (t, h, cls) { return h ? '<h2 class="xh-h' + (cls ? " " + cls : "") + '">' + t + '</h2><div class="xh-box">' + h + "</div>" : ""; };
    var all = sec(T("Urgente", "Urgent"), urg.join(""), "r") + sec(T("Sus próximas entrevistas", "Your upcoming interviews"), info.join("")) + sec(T("Esta semana", "This week"), wk.join("")) + sec(T("Sus tareas", "Your tasks"), tasks);
    return all || '<div class="xh-none"><i>' + ti("check") + "</i><div><b>" + T("Todo al día ✓", "All caught up ✓") + "</b><span>" + T("No tiene nada pendiente por ahora.", "Nothing pending for now.") + "</span></div></div>";
  }
  /* Botones grandes (aviso / reunión) y cuadrícula de secciones: el «tablero» del ejecutivo */
  function teamHeroExtra() {
    var n = A.hoyN || {}, c = [];
    if (n.u) c.push('<span class="r"><i></i>' + n.u + T(n.u === 1 ? " urgente" : " urgentes", " urgent") + "</span>");
    if (n.i) c.push('<span class="g"><i></i>' + n.i + T(n.i === 1 ? " entrevista" : " entrevistas", n.i === 1 ? " interview" : " interviews") + "</span>");
    if (n.w) c.push('<span><i></i>' + n.w + T(" esta semana", " this week") + "</span>");
    if (n.t) c.push('<span><i></i>' + n.t + T(n.t === 1 ? " tarea" : " tareas", n.t === 1 ? " task" : " tasks") + "</span>");
    if (!c.length) c.push('<span class="ok"><i></i>' + T("Todo al día", "All caught up") + "</span>");
    return '<div class="xp-sum">' + c.join("") + '</div><div class="xp-qa"><a href="/app/team/aviso">' + xii("send") + T("Aviso", "Notice") + '</a><a href="/app/team/reunion">' + xii("zoom") + T("Reunión", "Meeting") + '</a><button data-a="xishare">' + xii("link") + T("Compartir", "Share") + "</button></div>";
  }
  /* Enlaces para compartir: instalar la app y llenar la aplicación de membresía */
  var XS = [
    { k: "app", url: "https://kaie44.org/app", ic: "mobile", t: ["Instalar la app de KAI", "Install the KAI app"], d: ["Para miembros: credencial, eventos, avisos y Concierge", "For members: credential, events, notices and Concierge"],
      m: ["Le comparto la app de KAI. Ábrala en su celular e instálela en su pantalla de inicio: https://kaie44.org/app", "Here is the KAI app. Open it on your phone and install it on your home screen: https://kaie44.org/app"] },
    { k: "apply", url: "https://kaie44.org/apply", ic: "doc", t: ["Aplicación de membresía", "Membership application"], d: ["Para pastores que quieren ser miembros", "For pastors who want to become members"],
      m: ["Le comparto el enlace para llenar su aplicación de membresía de Kingdom Alliance International: https://kaie44.org/apply", "Here is the link to fill out your membership application for Kingdom Alliance International: https://kaie44.org/apply"] }
  ];
  function xiShareSheet() {
    var lang = L_() === "en" ? 1 : 0;
    function body() {
      return '<div class="xf-shh"><small>' + T("Enlaces", "Links") + "</small><h3>" + T("Compartir", "Share") + "</h3><p>" + T("Copie o envíe el enlace. El mensaje va en el idioma que escoja.", "Copy or send the link. The message goes in the language you choose.") + '</p></div>' +
        '<div class="xf-chipsel sm xs-lang">' + [["0", "Español"], ["1", "English"]].map(function (o) { return '<button type="button" data-l="' + o[0] + '" aria-pressed="' + (String(lang) === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div>" +
        XS.map(function (x) {
          return '<div class="xs-c"><div class="xs-t"><span class="ic">' + xii(x.ic) + "</span><div><b>" + T(x.t[0], x.t[1]) + "</b><small>" + T(x.d[0], x.d[1]) + '</small><a href="' + x.url + '" target="_blank" rel="noopener">' + x.url.replace("https://", "") + '</a></div></div><div class="xs-b">' +
            '<button data-xs="copy" data-k="' + x.k + '">' + xii("link") + T("Copiar", "Copy") + '</button><a data-xs="sms" href="sms:?&body=' + encodeURIComponent(x.m[lang]) + '">' + xii("chat") + T("Texto", "Text") + "</a>" +
            (navigator.share ? '<button data-xs="share" data-k="' + x.k + '">' + xii("send") + T("Compartir", "Share") + "</button>" : "") + "</div></div>";
        }).join("");
    }
    var d = xiSheet(body());
    d.classList.add("xs-sh");
    d.addEventListener("click", async function (e) {
      var l = e.target.closest("[data-l]"); if (l && d.contains(l)) { lang = +l.dataset.l; d.querySelector(".pn").innerHTML = '<i class="gr"></i><button class="xf-x" data-x="1" aria-label="' + T("Cerrar", "Close") + '">' + xii("x") + "</button>" + body(); return; }
      var b = e.target.closest("[data-xs]"); if (!b) return;
      var x = XS.filter(function (z) { return z.k === b.dataset.k; })[0];
      if (b.dataset.xs === "copy") { e.preventDefault(); try { await navigator.clipboard.writeText(x.url); xfToast(T("Enlace copiado", "Link copied")); } catch (er) { prompt(T("Copie este enlace:", "Copy this link:"), x.url); } }
      if (b.dataset.xs === "share") { e.preventDefault(); try { await navigator.share({ text: x.m[lang] }); } catch (er) {} }
    });
  }
  function teamGridHTML() {
    var o = (A.team && A.team.ov) || {}, a = o.apps || {}, apE = has("admin", "membership", "president", "care");
    var G = [
      ["/app/team/seguimiento", "fu", T("Seguimiento", "Follow-ups"), A.fuCount || 0, "n"],
      ["/app/team/entrevistas", "iv", T("Entrevistas", "Interviews"), xiCount(), "n"],
      apE ? ["/staff/apps", "doc", T("Aplicaciones", "Applications"), a["new"] || 0, "b"] : null,
      has("admin", "treasury") ? ["/staff/members/pay", "pay", T("Pagos", "Payments"), o.pay_claimed || 0, "g"] : null,
      has("president") ? ["/staff/inbox", "gavel", T("Aprobación", "Approval"), a.recommended || 0, "g"] : null,
      ["/staff/members", "users", T("Miembros", "Members"), 0, "b"],
      apE ? ["/app/team/cc", "chat", "Concierge", A.ccCount || 0, "t"] : null,
      has("care") ? ["/staff/care", "heart", T("Cuidado pastoral", "Pastoral care"), o.care || 0, "t"] : null,
      apE ? ["/staff/needs", "chart", T("Necesidades", "Needs"), 0, "t"] : null,
      ["/staff/events", "ev", T("Eventos", "Events"), 0, "g"]
    ].filter(Boolean);
    return '<div class="xp-panel"><div class="xp-ph"><b>' + T("Su panel", "Your panel") + "</b></div><div class=\"xp-grid\">" + G.map(function (g) {
      return '<a class="xp-t c-' + g[4] + '" href="' + g[0] + '"><span class="ic">' + xii(g[1]) + (g[3] ? '<i class="bd">' + g[3] + "</i>" : "") + "</span><b>" + g[2] + "</b>" + (xiWeb(g[0]) ? '<em class="w" title="' + T("Abre el panel web", "Opens the web panel") + '">↗</em>' : "") + "</a>";
    }).join("") + "</div>" + (G.some(function (g) { return xiWeb(g[0]); }) ? '<p class="xp-note">↗ ' + T("Se abre en el panel web por ahora", "Opens in the web panel for now") + "</p>" : "") + "</div>";
  }
  /* Menú de Equipo en el mismo orden que el panel */
  function teamMenuHTML() {
    var o = (A.team && A.team.ov) || {}, a = o.apps || {};
    function row(href, ic, label, sub, n, hot) {
      var web = xiWeb(href);
      return '<a class="kt-row k-' + ic + (hot && n ? " hot" : "") + '" href="' + href + '"><span class="ic">' + xii(ic) + '</span><span class="tx"><b>' + label + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span>" + (n ? '<i class="kt-n">' + n + "</i>" : "") + (web ? '<span class="xh-web">' + T("Panel web", "Web panel") + " " + xii("ext") + "</span>" : '<span class="ch">' + ti("chev") + "</span>") + "</a>";
    }
    function grp(t, rows) { rows = rows.filter(Boolean); return rows.length ? '<h3 class="xh-lbl">' + t + '</h3><div class="kt-list">' + rows.join("") + "</div>" : ""; }
    var apE = has("admin", "membership", "president", "care");
    var unas = xiUnassigned().length, myP = xiMyPend().length;
    var memSub = [o.to_print || o.printed ? T(((o.to_print || 0) + (o.printed || 0)) + " credenciales por imprimir", ((o.to_print || 0) + (o.printed || 0)) + " credentials to print") : "", o.renew_soon || o.expired ? T(((o.renew_soon || 0) + (o.expired || 0)) + " renovaciones", ((o.renew_soon || 0) + (o.expired || 0)) + " renewals") : "", o.no_contact ? T(o.no_contact + " sin contacto en 90 días", o.no_contact + " no contact in 90 days") : ""].filter(Boolean).join(" · ") || T("Credenciales, renovaciones y contacto", "Credentials, renewals and contact");
    var h = grp(T("Membresía", "Membership"), [
      row("/app/team/seguimiento", "fu", T("Seguimiento", "Follow-ups"), xfMine() ? T("Sus llamadas después de los eventos", "Your calls after events") : T("Llamadas después de los eventos", "Calls after events"), A.fuCount || 0, 1),
      apE ? row("/staff/apps", "doc", T("Aplicaciones", "Applications"), T((a["new"] || 0) + " nuevas · " + (a.in_review || 0) + " en revisión", (a["new"] || 0) + " new · " + (a.in_review || 0) + " in review"), a["new"] || 0, 1) : "",
      has("admin", "treasury") ? row("/staff/members/pay", "pay", T("Pagos", "Payments"), o.pay_claimed ? T(o.pay_claimed + " dicen que ya pagaron por Zelle", o.pay_claimed + " say they paid by Zelle") : T("Aprobados que aún no pagan: ", "Approved, not yet paid: ") + (o.pay_pending || 0), o.pay_claimed || 0, 1) : "",
      row("/app/team/entrevistas", "iv", T("Entrevistas", "Interviews"), myP ? T("Confirme si puede ir", "Confirm whether you can go") : xiBoss() && unas ? T(unas + " sin asignar", unas + " unassigned") : T("Conversaciones de bienvenida", "Welcome conversations"), xiCount(), 1),
      has("president") ? row("/staff/inbox", "gavel", T("Aprobación", "Approval"), T("Aplicaciones que esperan su decisión", "Applications awaiting your decision"), a.recommended || 0, 1) : "",
      row("/staff/members", "users", T("Miembros", "Members"), memSub, 0)
    ]);
    h += grp(T("Cuidado pastoral", "Pastoral care"), [
      apE ? row("/app/team/cc", "chat", "Concierge", A.ccCount ? T("Pastores esperando respuesta", "Pastors waiting for an answer") : T("Peticiones de ayuda de los pastores", "Help requests from pastors"), A.ccCount || 0, 1) : "",
      has("care") ? row("/staff/care", "heart", T("Cuidado pastoral", "Pastoral care"), T("Pastores que necesitan atención", "Pastors who need attention"), o.care || 0, 1) : "",
      apE ? row("/staff/needs", "chart", T("Necesidades", "Needs"), T("Lo que piden los pastores", "What pastors are asking for"), 0) : ""
    ]);
    h += grp(T("Actividades", "Activities"), [row("/staff/events", "ev", T("Eventos", "Events"), T("Registros, check-in, fotos y reportes", "Registrations, check-in, photos and reports"), 0)]);
    h += grp(T("Comunicación", "Communication"), [
      row("/app/team/aviso", "send", T("Enviar aviso", "Send notice"), T("A todos, al Board o a una persona", "To all, the Board or one person"), 0),
      row("/app/team/reunion", "zoom", T("Nueva reunión", "New meeting"), T("Zoom, calendario y confirmación", "Zoom, calendar and RSVP"), 0)
    ]);
    return h;
  }

  /* Entrevistas */
  function xiPills(x) { return (x.people || []).map(function (p, i) { var c = p.ans === "yes" ? "g" : p.ans === "no" ? "r" : "y", ic = p.ans === "yes" ? "✓ " : p.ans === "no" ? "✗ " : "… "; return '<i class="xi-pl ' + c + '">' + ic + esc(p.name) + (i === 0 && x.mode === "zoom" ? T(" · su Zoom", " · their Zoom") : "") + "</i>"; }).join(""); }
  function xiCard(x, mineView) {
    var k = x.status, me = xiMe(), now = Date.now(), req = x.req || [], r0 = xiReq(req[0]), at = k === "unassigned" ? r0 : x.starts_at, gray = k === "done";
    var paid = (x.apps || []).every(function (a) { return a.paid; });
    var sub = (x.couple ? T("Matrimonio", "Couple") : T("Persona", "Individual")) + " · " + (x.apps || []).map(function (a) { return a.app_no; }).join(", ");
    var when = "", flag = "", act = "";
    if (k === "unassigned") {
      when = req.length ? req.map(function (q, i) { return i ? "<span>" + T("o ", "or ") + esc(xiWhen(xiReq(q))) + "</span>" : "<b>" + esc(xiWhen(xiReq(q))) + "</b>"; }).join("") + '<span class="lb">' + T("Fecha que pidió", "Requested date") + "</span>" : '<i class="xi-pl y">' + T("Sin fecha · llamar para agendar", "No date · call to schedule") + "</i>";
      var no = (x.people || []).filter(function (p) { return p.ans === "no"; });
      if (no.length) flag = '<i class="xi-pl r">' + esc(no.map(function (p) { return p.name.split(" ")[0]; }).join(", ")) + T(" no puede · reasignar", " can't · reassign") + "</i>";
      else if (r0 && new Date(r0).getTime() < now && !(req[1] && new Date(xiReq(req[1])).getTime() > now)) flag = '<i class="xi-pl rr">' + T("Ya pasó la fecha · llamar para escoger otra", "Date passed · call to pick another") + "</i>";
      if (xiBoss()) act = '<button class="xi-b nv" data-a="xiassign" data-id="' + esc(x.id) + '">' + T("Asignar", "Assign") + "</button>";
    } else {
      when = "<b>" + esc(xiWhen(x.starts_at)) + "</b><span>" + esc(xiMode(x.mode)) + (x.mode === "person" && x.place ? " · " + esc(x.place) : "") + "</span>";
      flag = xiPills(x);
      var mine = (x.people || []).filter(function (p) { return p.email === me; })[0], t = x.starts_at ? new Date(x.starts_at).getTime() : 0;
      if (k !== "done" && (x.people || []).some(function (p) { return p.ans === "no"; })) flag += '<i class="xi-pl r">' + T("Falta 1 persona", "1 person missing") + "</i>";
      var B = [];
      if (k !== "done" && mine && mine.ans === "pending") { B.push('<button class="xi-b gd" data-a="xiyes" data-id="' + esc(x.id) + '">' + T("Sí puedo", "I can") + "</button>"); B.push('<button class="xi-b ln" data-a="xino" data-id="' + esc(x.id) + '">' + T("No puedo", "I can't") + "</button>"); }
      else {
        if (k !== "done" && x.mode === "zoom" && x.link && (xiBoss() || mine) && t - now < 3 * 3600e3 && t > now - 3 * 3600e3) B.push('<a class="xi-b gd" href="' + esc(x.link) + '" target="_blank" rel="noopener">' + xii("zoom") + T("Entrar al Zoom", "Join Zoom") + "</a>");
        if (k === "confirmed" && (xiBoss() || mine)) B.push('<a class="xi-b nv" href="/app/team/entrevista/' + esc(((x.apps || [])[0] || {}).id) + '">' + T("Hacer la entrevista", "Do the interview") + "</a>");
        else if (k === "done" && (xiBoss() || mine)) B.push('<a class="xi-b ln" href="/app/team/entrevista/' + esc(((x.apps || [])[0] || {}).id) + '">' + T("Ver / editar", "View / edit") + "</a>");
        if (k !== "done" && xiBoss() && !mineView) B.push('<button class="xi-b ln" data-a="xiassign" data-id="' + esc(x.id) + '">' + T("Cambiar", "Change") + "</button>");
      }
      act = B.join("");
    }
    return '<div class="xi-c' + (gray ? " g" : "") + '"><div class="t">' + (at ? xfCal(at, gray) : '<span class="xf-cal g"><small>—</small><b>?</b></span>') + '<span class="tx"><b>' + esc(xiName(x)) + "</b><small>" + esc(sub) + ' · <em class="' + (paid ? "ok" : "no") + '">' + (paid ? T("ya pagó", "paid") : T("falta pago", "payment pending")) + '</em></small></span></div><div class="w">' + when + "</div>" + (flag ? '<div class="p">' + flag + "</div>" : "") + (act ? '<div class="a">' + act + "</div>" : "") + "</div>";
  }
  function xiTabParam() { try { return new URLSearchParams(location.search).get("t") || ""; } catch (e) { return ""; } }
  function xiHTML() {
    var path = location.pathname, back = xfHead("/app/team", T("Equipo", "Team"));
    var mId = path.match(/^\/app\/team\/entrevista\/([0-9a-f-]{20,})/i);
    if (mId) return xfHead("/app/team/entrevistas", T("Entrevistas", "Interviews")) + '<div id="xi-iv" data-id="' + esc(mId[1]) + '"><div class="ka-load"><div class="ka-sp"></div></div></div>';
    if (/\/entrevistas\/guia/.test(path)) return xiGuideHTML();
    if (!A.iv || (!A.iv.data && !A.iv.err)) { xiLoad(); return back + '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    if (!A.iv.data) return back + '<div class="ka-card"><h3>' + T("No pudimos cargar las entrevistas", "We couldn't load the interviews") + "</h3><p>" + T("Revise su internet e intente de nuevo.", "Check your internet and try again.") + '</p><button class="ka-btn navy" data-a="xiretry">' + T("Intentar de nuevo", "Try again") + "</button></div>";
    if (Date.now() - A.iv.at > 60e3) setTimeout(function () { xiLoad(true); }, 0);
    var L = xiList(), me = xiMe(), now = Date.now();
    var G = { unassigned: [], waiting: [], confirmed: [], done: [] };
    L.forEach(function (x) { (G[x.status] || G.unassigned).push(x); });
    ["unassigned", "waiting", "confirmed"].forEach(function (k) { G[k].sort(function (a, b) { return String(xiFirst(a)).localeCompare(String(xiFirst(b))); }); });
    G.done.sort(function (a, b) { return String(xiFirst(b)).localeCompare(String(xiFirst(a))); });
    var mine = L.filter(function (x) { return x.status !== "done" && (x.people || []).some(function (p) { return p.email === me && p.ans !== "no"; }); }).sort(function (a, b) { return String(xiFirst(a)).localeCompare(String(xiFirst(b))); });
    var tab = A.ivTab || xiTabParam() || (G.unassigned.length && xiBoss() ? "unassigned" : G.waiting.length ? "waiting" : G.confirmed.length ? "confirmed" : "unassigned");
    var z = A.iv.zoom && A.iv.zoom.url;
    var h = back + '<div class="xi-top"><h1>' + T("Entrevistas", "Interviews") + "</h1><p>" + T("Conversaciones de bienvenida con cada aplicación", "Welcome conversations with each application") + '</p><div class="xi-lk"><a href="/app/team/entrevistas/guia">' + xii("book") + T("Guía de la entrevista", "Interview guide") + '</a><button data-a="xizoom">' + xii("zoom") + (z ? T("Mi Zoom", "My Zoom") : T("Guardar mi Zoom", "Save my Zoom")) + (z ? ' <i class="ok">✓</i>' : ' <i class="no">!</i>') + "</button></div></div>";
    if (mine.length) h += '<h2 class="xh-h">' + T("Mis entrevistas", "My interviews") + '</h2><div class="xi-list">' + mine.map(function (x) { return xiCard(x, 1); }).join("") + "</div>";
    var TB = [["unassigned", T("Sin asignar", "Unassigned"), "r"], ["waiting", T("Por confirmar", "To confirm"), "y"], ["confirmed", T("Confirmadas", "Confirmed"), "n"], ["done", T("Hechas", "Done"), "g"]];
    h += '<h2 class="xh-h">' + (mine.length ? T("Todas", "All") : T("Bandeja", "Inbox")) + '</h2><div class="xi-k4">' + TB.map(function (t) { return '<button class="' + t[2] + '" data-a="xitab" data-v="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '"><b>' + G[t[0]].length + "</b><span>" + t[1] + "</span></button>"; }).join("") + "</div>";
    var list = G[tab] || [];
    h += list.length ? '<div class="xi-list">' + list.map(function (x) { return xiCard(x); }).join("") + "</div>" : '<div class="kt-none">' + ti("check") + ({ unassigned: T("No hay entrevistas por asignar.", "No interviews to assign."), waiting: T("Nadie está esperando respuesta.", "Nothing is waiting for a reply."), confirmed: T("No hay entrevistas confirmadas.", "No confirmed interviews."), done: T("Todavía no hay entrevistas hechas.", "No interviews done yet.") }[tab]) + "</div>";
    return h;
  }
  function xiGuideHTML() {
    var SC = window.KAIAPP_SCHEMA || { B: [] }, es = L_() === "es", Lb = function (a) { return a ? (es ? a[0] : a[1]) : ""; };
    var B = (SC.B || []).filter(function (s) { return s.id !== "b6"; });
    var secs = B.map(function (s, i) { var q = (s.f || []).filter(function (f) { return f.l && f.type !== "note" && f.type !== "sub"; }).map(function (f) { return "<li>" + esc(Lb(f.l)) + "</li>"; }).join(""); return '<div class="xi-gs"><h3><i>' + (i + 1) + "</i>" + esc(Lb(s.t)) + "</h3>" + (q ? "<ol>" + q + "</ol>" : "") + "</div>"; }).join("");
    return xfHead("/app/team/entrevistas", T("Entrevistas", "Interviews")) + '<div class="xi-top"><h1>' + T("Guía de la entrevista", "Interview guide") + "</h1><p>" + T("Lo que se pregunta en cada conversación de bienvenida", "What to ask in every welcome conversation") + "</p></div>" +
      '<div class="xi-gn"><b>' + T("Antes de empezar", "Before you start") + "</b><ul><li>" + T("Las respuestas se escriben con <b>Hacer la entrevista</b>; la sección «¿En qué podemos servirle?» alimenta <b>Necesidades</b>.", "Answers are entered with <b>Do the interview</b>; the “How can we serve you?” section feeds <b>Needs</b>.") + "</li><li>" + T("Pida ver el certificado de ordenación y confirme las dos referencias.", "Ask to see the ordination certificate and confirm both references.") + "</li><li>" + T("La sección confidencial de cuidado pastoral solo la llena el equipo de Cuidado pastoral.", "The confidential pastoral care section is filled in only by the Pastoral care team.") + "</li></ul></div>" + secs;
  }
  function xiFind(id) { return xiList().filter(function (x) { return x.id === id; })[0]; }
  async function xiAnswer(id, ans, b) {
    b.disabled = true;
    try { var r = await sb().rpc("staff_iv_answer", { p_app: id, p_ans: ans }); if (r.error) throw r.error; xfToast(ans === "yes" ? T("Confirmado. Gracias.", "Confirmed. Thank you.") : T("Listo. Avisamos para reasignarla.", "Done. We'll reassign it.")); await xiLoad(true); }
    catch (e) { b.disabled = false; xfToast(T("No se pudo guardar. Intente de nuevo.", "Couldn't save. Try again."), 1); }
  }
  async function xiClick(k, a) {
    if (k === "xitab") { A.ivTab = a.dataset.v; paint(); return true; }
    if (k === "xiretry") { A.iv = null; paint(); return true; }
    if (k === "xiyes") { await xiAnswer(a.dataset.id, "yes", a); return true; }
    if (k === "xino") { if (!a.dataset.armed) { a.dataset.armed = 1; a.textContent = T("¿Seguro? No puedo", "Sure? I can't"); return true; } await xiAnswer(a.dataset.id, "no", a); return true; }
    if (k === "xizoom") { xiZoomSheet(); return true; }
    if (k === "xishare") { xiShareSheet(); return true; }
    if (k === "xiassign") { xiAssignSheet(xiFind(a.dataset.id)); return true; }
    return false;
  }
  function xiSheet(inner) {
    var old = $("xf-sh"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "xf-sh"; d.className = "ka-sheet xf-sh xi-sh";
    d.innerHTML = '<div class="bg" data-x="1"></div><div class="pn" role="dialog" aria-modal="true"><i class="gr"></i><button class="xf-x" data-x="1" aria-label="' + T("Cerrar", "Close") + '">' + xii("x") + "</button>" + inner + "</div>";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target.closest("[data-x]")) xfClose(); });
    return d;
  }
  function xiZoomSheet() {
    var u = (A.iv && A.iv.zoom && A.iv.zoom.url) || "";
    var d = xiSheet('<div class="xf-shh"><small>' + T("Entrevistas", "Interviews") + "</small><h3>" + T("Mi Zoom", "My Zoom") + "</h3><p>" + T("Pegue el enlace de su sala personal de Zoom (el que trae ?pwd=). Cuando le asignen una entrevista, se usa este enlace.", "Paste your Zoom personal room link (the one with ?pwd=). It's used when you're assigned an interview.") + "</p></div>" +
      '<input id="xi-zu" class="xf-in" type="url" inputmode="url" placeholder="https://us06web.zoom.us/j/…?pwd=…" value="' + esc(u) + '">' + (u ? '<a class="xi-zt" href="' + esc(u) + '" target="_blank" rel="noopener">' + xii("zoom") + T("Probar mi Zoom", "Test my Zoom") + "</a>" : "") +
      '<p class="ka-msg" id="xi-zm"></p><button class="ka-btn navy wide" id="xi-zgo">' + T("Guardar", "Save") + "</button>");
    $("xi-zgo").onclick = async function () {
      var b = this, v = $("xi-zu").value.trim(); if (v && !/^https?:\/\//i.test(v)) v = "https://" + v;
      b.disabled = true;
      try { var r = await sb().rpc("staff_zoom_set", { p_url: v }); if (r.error) throw r.error; A.iv.zoom = Object.assign({}, A.iv.zoom, { url: v }); A.iv.zoom.all = A.iv.zoom.all || {}; A.iv.zoom.all[xiMe()] = v; xfClose(); xfToast(T("Zoom guardado", "Zoom saved")); paint(); }
      catch (e) { b.disabled = false; $("xi-zm").textContent = (e && e.message) || T("No se pudo guardar.", "Couldn't save."); $("xi-zm").className = "ka-msg err"; }
    };
  }
  function xiAssignSheet(x) {
    if (!x) return;
    var req = x.req || [], team = ((A.iv && A.iv.team) || []).filter(function (t) { return t.email; }), Z = (A.iv && A.iv.zoom && A.iv.zoom.all) || {};
    var order = (x.people || []).filter(function (p) { return p.ans !== "no"; }).map(function (p) { return p.email; });
    if (!order.length && team.some(function (t) { return t.email === "alan@kaie44.org"; })) order = ["alan@kaie44.org"];
    var opts = req.map(function (q) { return xiReq(q); }).filter(Boolean);
    var cur = x.starts_at ? String(opts.map(function (o) { return new Date(o).getTime(); }).indexOf(new Date(x.starts_at).getTime())) : (opts.length ? "0" : "other"); if (cur === "-1") cur = "other";
    var mode = x.mode || "zoom", p2 = function (n) { return ("0" + n).slice(-2); };
    var oDate = x.starts_at ? xfD(x.starts_at, { year: "numeric" }).replace(/\D/g, "") + "-" + p2(+xfD(x.starts_at, { month: "numeric" })) + "-" + p2(+xfD(x.starts_at, { day: "numeric" })) : "";
    var oTime = x.starts_at ? p2(+new Date(x.starts_at).toLocaleString("en-US", { timeZone: XI_TZ, hour: "numeric", hour12: false }) % 24) + ":" + p2(+new Date(x.starts_at).toLocaleString("en-US", { timeZone: XI_TZ, minute: "numeric" })) : "19:00";
    var d = xiSheet('<div class="xf-shh"><small>' + T("Asignar entrevista", "Assign interview") + "</small><h3>" + esc(xiName(x)) + "</h3><p>" + esc((x.apps || []).map(function (a) { return a.app_no; }).join(", ")) + "</p></div>" +
      '<small class="xf-lb">' + T("Fecha", "Date") + '</small><div class="xi-op">' + opts.map(function (o, i) { return '<label><input type="radio" name="xid" value="' + i + '"' + (cur === String(i) ? " checked" : "") + "><span><b>" + (i ? T("2ª opción que pidió", "2nd choice") : T("1ª opción que pidió", "1st choice")) + "</b>" + esc(xiWhen(o)) + "</span></label>"; }).join("") +
      '<label><input type="radio" name="xid" value="other"' + (cur === "other" ? " checked" : "") + "><span><b>" + T("Otra fecha", "Other date") + '</b><span class="xi-oth"><input type="date" id="xi-od" value="' + oDate + '"><input type="time" id="xi-ot" step="900" value="' + oTime + '"></span></span></label></div>' +
      '<small class="xf-lb">' + T("Quién va", "Who goes") + ' <em>' + T("· el primero es el anfitrión", "· the first one hosts") + '</em></small><div class="xi-pp">' + team.map(function (t) { return '<label><input type="checkbox" value="' + esc(t.email) + '"' + (order.indexOf(t.email) >= 0 ? " checked" : "") + '><span class="nm">' + esc(t.name || t.email) + (Z[t.email] ? " <i>Zoom</i>" : "") + "</span><em></em></label>"; }).join("") + '</div><p class="xi-warn" id="xi-cw"></p>' +
      '<small class="xf-lb">' + T("Cómo", "How") + '</small><div class="xf-chipsel" id="xi-md">' + [["zoom", "Zoom"], ["person", T("En persona", "In person")], ["phone", T("Por teléfono", "By phone")]].map(function (m) { return '<button type="button" data-v="' + m[0] + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + "</button>"; }).join("") + '</div><div id="xi-mx"></div>' +
      '<small class="xf-lb">' + T("Nota para el equipo (opcional)", "Note for the team (optional)") + '</small><input id="xi-nt" class="xf-in" value="' + esc(x.note || "") + '">' +
      '<p class="ka-msg" id="xi-am"></p><button class="ka-btn navy wide" id="xi-ago">' + T("Asignar y enviar invitaciones", "Assign and send invitations") + "</button>");
    function mx() {
      var h = order[0] || "", hn = (team.filter(function (t) { return t.email === h; })[0] || {}).name || "", box = $("xi-mx"), lk = $("xi-lk"), kv = lk ? lk.value : null;
      if (mode === "zoom") { var zz = Z[h] || ""; box.innerHTML = '<input id="xi-lk" class="xf-in" type="url" placeholder="https://zoom.us/j/…" value="' + esc(kv != null && box.dataset.h === h ? kv : (x.mode === "zoom" && x.link && (x.people || [])[0] && x.people[0].email === h ? x.link : zz)) + '">' + (!zz && h ? '<p class="xi-warn">' + esc(hn) + T(" no tiene Zoom guardado · pegue un enlace.", " has no saved Zoom · paste a link.") + "</p>" : h ? '<p class="xi-okm">' + T("Zoom de ", "Zoom of ") + esc(hn) + "</p>" : ""); }
      else if (mode === "person") box.innerHTML = '<input id="xi-pl" class="xf-in" placeholder="' + T("Dirección o lugar", "Address or place") + '" value="' + esc(x.place || "") + '">';
      else box.innerHTML = '<p class="xi-okm">' + (hn ? esc(hn) + T(" le llama a la familia a la hora acordada.", " calls the family at the agreed time.") : T("Escoja quién llama.", "Choose who calls.")) + "</p>";
      box.dataset.h = h;
      var care = order.some(function (e) { var t = team.filter(function (z) { return z.email === e; })[0]; return t && (t.roles || []).indexOf("care") >= 0; });
      $("xi-cw").textContent = order.length && !care ? T("Nadie de Cuidado pastoral va · la sección confidencial quedará pendiente.", "No one from Pastoral care is going · the confidential section will stay pending.") : "";
      d.querySelectorAll(".xi-pp label").forEach(function (l) { var e = l.querySelector("input").value, i = order.indexOf(e); l.querySelector("em").textContent = i === 0 ? T("Anfitrión", "Host") : i > 0 ? T("Acompaña", "Joins") : ""; l.classList.toggle("on", i >= 0); });
    }
    d.querySelectorAll(".xi-pp input").forEach(function (c) { c.onchange = function () { if (c.checked) { if (order.indexOf(c.value) < 0) order.push(c.value); } else order = order.filter(function (e) { return e !== c.value; }); mx(); }; });
    $("xi-md").addEventListener("click", function (ev) { var t = ev.target.closest("button"); if (!t) return; mode = t.dataset.v; this.querySelectorAll("button").forEach(function (z) { z.setAttribute("aria-pressed", String(z === t)); }); mx(); });
    ["xi-od", "xi-ot"].forEach(function (id) { $(id).addEventListener("focus", function () { d.querySelector("input[name=xid][value=other]").checked = true; }); });
    mx();
    $("xi-ago").onclick = async function () {
      var b = this, msg = $("xi-am"), dv = (d.querySelector("input[name=xid]:checked") || {}).value, iso;
      msg.className = "ka-msg err";
      if (dv === "other") { var od = $("xi-od").value, ot = $("xi-ot").value; if (!od || !ot) { msg.textContent = T("Escoja el día y la hora.", "Pick the day and time."); return; } iso = xiIso(od, ot); }
      else if (dv != null && opts[+dv]) iso = opts[+dv]; else { msg.textContent = T("Escoja la fecha.", "Pick the date."); return; }
      if (new Date(iso).getTime() < Date.now()) { msg.textContent = T("Esa fecha ya pasó. Escoja otra.", "That date has passed. Pick another."); return; }
      if (!order.length) { msg.textContent = T("Marque quién va.", "Tick who goes."); return; }
      var lk = $("xi-lk"), pl = $("xi-pl"), link = lk ? lk.value.trim() : "", place = pl ? pl.value.trim() : "";
      if (mode === "zoom" && !link) { msg.textContent = T("Pegue el enlace de Zoom.", "Paste the Zoom link."); return; }
      if (mode === "zoom" && !/^https?:\/\//i.test(link)) link = "https://" + link;
      if (mode === "person" && !place) { msg.textContent = T("Escriba la dirección.", "Write the address."); return; }
      var clash = xiList().filter(function (y) { return y.id !== x.id && y.status !== "done" && y.starts_at && Math.abs(new Date(y.starts_at) - new Date(iso)) < 3600e3 && (y.people || []).some(function (p) { return p.ans !== "no" && order.indexOf(p.email) >= 0; }); })[0];
      if (clash && !b.dataset.armed) { b.dataset.armed = 1; msg.textContent = T("Ojo: ", "Heads up: ") + xiName(clash) + T(" tiene entrevista a esa hora con la misma persona. Toque otra vez para asignar de todos modos.", " has an interview at that time with the same person. Tap again to assign anyway."); b.textContent = T("Asignar de todos modos", "Assign anyway"); return; }
      b.disabled = true; msg.textContent = "";
      try {
        var r = await sb().rpc("staff_iv_assign", { p_app: x.id, p_starts: iso, p_mode: mode, p_link: mode === "zoom" ? link : null, p_place: mode === "person" ? place : null, p_people: order, p_note: $("xi-nt").value.trim() || null });
        if (r.error) throw r.error;
        xfClose(); xfToast(T("Asignada. Las invitaciones van en camino.", "Assigned. Invitations are on their way.")); A.ivTab = "waiting"; await xiLoad(true);
      } catch (e) { b.disabled = false; msg.textContent = (e && e.message) || T("No se pudo asignar.", "Couldn't assign."); }
    };
  }

  /* Hacer la entrevista (referencias, ordenación, Parte B y cuidado pastoral · todo opcional) */
  async function xiMount() {
    var box = $("xi-iv"); if (!box || box.dataset.on) return; box.dataset.on = 1;
    var id = box.dataset.id, c = sb(), SC = window.KAIAPP_SCHEMA || { A: [], B: [], C: [], NEEDS: [] };
    try {
      var rr = await Promise.all([c.rpc("staff_interview_get", { p_id: id }), c.rpc("staff_interview_extra_get", { p_id: id }), A.iv && A.iv.team ? { data: A.iv.team } : c.rpc("staff_team")]);
      if (rr[0].error) throw rr[0].error;
      var x = rr[0].data || {}, ex = (!rr[1].error && rr[1].data) || {}, hasEx = !rr[1].error && !!rr[1].data; x.adata = ex.adata; x.needs = ex.needs;
      var M = JSON.parse(JSON.stringify(x.interview || {})), R = JSON.parse(JSON.stringify(x.refs || {})), C = JSON.parse(JSON.stringify(x.care || {}));
      var careEdit = !!(x.care_role || !x.care_saved);
      var AD = x.adata || {}, IVA = SC.A.filter(function (s) { return s.off; }), IVB = SC.B.filter(function (s) { return s.off && s.id !== "b6"; });
      var XA = {}, XB = JSON.parse(JSON.stringify((x.needs && x.needs.data) || {}));
      IVA.forEach(function (s) { s.f.forEach(function (f) { if (f.k && AD[f.k] != null) XA[f.k] = JSON.parse(JSON.stringify(AD[f.k])); }); });
      if (x.needs && x.needs.priorities && !XB.priorities) XB.priorities = x.needs.priorities.slice();
      function lk(k) { return k in C ? C[k] : k in XA ? XA[k] : k in XB ? XB[k] : AD[k]; }
      if (!M.date) M.date = new Date().toLocaleDateString("en-CA", { timeZone: XI_TZ });
      M.who = M.who || (myName() ? [myName()] : []);
      var Lb = function (a) { return a ? (L_() === "en" ? (a[1] || a[0]) : a[0]) : ""; };
      function obj(s) { return s === "R" ? R : s === "M" ? M : s === "XA" ? XA : s === "XB" ? XB : C; }
      function v(o, k) { return o[k] == null ? "" : o[k]; }
      function inp(s, k, ph, type) { return '<input class="xf-in" data-src="' + s + '" data-k="' + k + '" type="' + (type || "text") + '" value="' + esc(v(obj(s), k)) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ">"; }
      function area(s, k, ph) { return '<textarea class="xf-in" data-src="' + s + '" data-k="' + k + '" rows="3"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ">" + esc(v(obj(s), k)) + "</textarea>"; }
      function btns(s, k, o, multi, max, num) { var cur = obj(s)[k]; return '<div class="xi-bt" data-src="' + s + '" data-k="' + k + '"' + (multi ? ' data-multi="1"' : "") + (max ? ' data-max="' + max + '"' : "") + (num ? ' data-num="1"' : "") + ">" + o.map(function (q) { var on = multi ? (cur || []).indexOf(q[0]) >= 0 : String(cur) === String(q[0]); return '<button type="button" data-v="' + esc(q[0]) + '"' + (on ? ' class="on"' : "") + ">" + esc(L_() === "en" ? (q[2] || q[1]) : q[1]) + "</button>"; }).join("") + "</div>"; }
      function q(label, inner, when, note) { return '<div class="xi-q"' + (when ? ' data-when="' + when + '"' : "") + ">" + (label ? "<label>" + label + "</label>" : "") + inner + (note ? "<small>" + note + "</small>" : "") + "</div>"; }
      var scaleO = [1, 2, 3, 4, 5].map(function (n) { return [String(n), String(n)]; });
      function scNote(f) { return f.sc ? esc(Lb([f.sc[0][0], f.sc[0][1]]) + " → " + Lb([f.sc[1][0], f.sc[1][1]])) : ""; }
      function cField(f) {
        var t = f.type || "text", L = esc(Lb(f.l));
        if (t === "sub" || t === "finbox" || t === "offer" || t === "care") return "";
        if (t === "scale") return q(L, btns("C", f.k, scaleO, 0, 0, 1), f.when, scNote(f));
        if (t === "radio") return q(L, btns("C", f.k, f.o), f.when);
        if (t === "checks") return q(L, btns("C", f.k, f.o.concat(f.other ? [["other", "Otro", "Other"]] : []), true) + (f.other ? '<div data-when="' + f.k + '=other">' + inp("C", f.k + "_other", T("¿Cuál?", "Which?")) + "</div>" : ""), f.when);
        if (t === "consent") return q("", '<label class="xi-chk"><input type="checkbox" data-src="C" data-k="fin_consent"' + (C.fin_consent ? " checked" : "") + "> " + T("Autoriza a KAI a compartir solo su nombre y contacto con el equipo de planeación financiera.", "Authorizes KAI to share only their name and contact with the financial planning team.") + "</label>", f.when);
        if (t === "area") return q(L, area("C", f.k), f.when);
        return q(L, inp("C", f.k), f.when);
      }
      function xField(s, f) {
        var t = f.type || "text"; if (!f.k || t === "sub" || t === "note") return "";
        var L = f.l ? esc(Lb(f.l)) : (t === "morphe" ? "Instituto Morphe" : "");
        if (t === "scale") return q(L, btns(s, f.k, scaleO, 0, 0, 1), f.when, scNote(f));
        if (t === "radio" || t === "select" || t === "morphe") return q(L, btns(s, f.k, f.o || []), f.when);
        if (t === "checks") return q(L, btns(s, f.k, f.o.concat(f.other ? [["other", "Otro", "Other"]] : []), true) + (f.other ? '<div data-when="' + f.k + '=other">' + inp(s, f.k + "_other") + "</div>" : ""), f.when);
        if (t === "pick") return q(L, btns(s, f.k, (SC.NEEDS || []).map(function (b) { return [b[0], b[1], b[2]]; }), true, 3), f.when, T("Hasta 3, en orden de importancia (el orden en que los toque).", "Up to 3, in order of importance (the order you tap them)."));
        if (t === "area") return q(L, area(s, f.k), f.when);
        return q(L, inp(s, f.k), f.when);
      }
      function groups(s, list) { return list.map(function (g) { return '<div class="xi-grp"><h4>' + esc(Lb(g.t)) + "</h4>" + g.f.map(function (f) { return xField(s, f); }).join("") + "</div>"; }).join(""); }
      var team = ((rr[2] && rr[2].data) || []).map(function (t) { return [t.name || t.email, t.name || t.email]; });
      var info = [[T("Teléfono", "Phone"), window.KPH ? KPH(x.phone) : x.phone, x.phone ? "tel:" + String(x.phone).replace(/[^\d+]/g, "") : ""], [T("Correo", "Email"), x.email, x.email ? "mailto:" + x.email : ""], [T("Iglesia", "Church"), [x.church, [x.city, x.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")], [T("Cónyuge", "Spouse"), x.spouse_name], [T("Ordenación (según su aplicación)", "Ordination (per application)"), [x.ordained_by, x.ordained_year].filter(Boolean).join(" · ")]].filter(function (r) { return r[1]; });
      var careH = careEdit ? SC.C.map(function (s) { return '<div class="xi-grp"><h4>' + esc(Lb(s.t)) + "</h4>" + s.f.map(cField).join("") + "</div>"; }).join("") : '<div class="xi-lock">' + xii("lock") + T("Las respuestas de cuidado pastoral ya se guardaron. Por confidencialidad, solo las ve el equipo de Cuidado pastoral.", "The pastoral care answers were already saved. For confidentiality, only the Pastoral care team can see them.") + "</div>";
      var done = !!((x.interview || {}).saved_at);
      var html = '<div class="xi-top"><h1>' + esc(x.name || "") + "</h1><p>" + T("Entrevista de membresía", "Membership interview") + " · " + esc(x.app_no || "") + (done ? ' · <b class="ok">' + T("ya registrada", "already recorded") + "</b>" : "") + "</p></div>" +
        '<div class="xi-tip">' + T("<b>Todo es opcional.</b> Platique con naturalidad y pregunte solo lo que fluya. Puede guardar y volver después.", "<b>Everything is optional.</b> Have a natural conversation and ask only what flows. You can save and come back later.") + "</div>" +
        '<div class="xi-card"><div class="xi-info">' + info.map(function (r) { return "<div><small>" + r[0] + "</small>" + (r[2] ? '<a href="' + esc(r[2]) + '">' + esc(r[1]) + "</a>" : "<p>" + esc(r[1]) + "</p>") + "</div>"; }).join("") + "</div></div>" +
        '<div class="xi-card"><h3><i>1</i>' + T("La entrevista", "The interview") + "</h3>" +
          q(T("Fecha", "Date"), inp("M", "date", "", "date")) +
          q(T("¿Quién la hizo?", "Who conducted it?"), btns("M", "who", team, true)) +
          q(T("¿Mostró su certificado de ordenación?", "Did they show their ordination certificate?"), btns("M", "ord_seen", [["y", "Sí", "Yes"], ["n", "No", "No"], ["none", "No lo tiene", "Doesn't have it"], ["na", "No se preguntó", "Not asked"]])) +
          q(T("Notas sobre su ordenación", "Notes about their ordination"), area("M", "ord_note", T("Ej.: se ordenó en 1995 en…", "E.g. ordained in 1995 at…"))) + "</div>" +
        '<div class="xi-card"><h3><i>2</i>' + T("Referencias pastorales", "Pastoral references") + "</h3>" + ["ref1", "ref2"].map(function (r, i) { return '<div class="xi-ref"><h4>' + T("Referencia ", "Reference ") + (i + 1) + "</h4>" + inp("R", r + "_name", T("Nombre", "Name")) + inp("R", r + "_rel", T("Iglesia o relación", "Church or relationship")) + inp("R", r + "_phone", T("Teléfono", "Phone"), "tel") + inp("R", r + "_email", T("Correo", "Email"), "email") + "</div>"; }).join("") + "</div>" +
        (hasEx ? '<div class="xi-card"><h3><i>3</i>' + T("Ministerio y formación", "Ministry and training") + "</h3>" + groups("XA", IVA) + "</div>" +
        '<div class="xi-card"><h3><i>4</i>' + T("¿En qué podemos servirle?", "How can we serve you?") + '</h3><p class="xi-nt">' + T("Alimenta Necesidades.", "Feeds Needs.") + "</p>" + groups("XB", IVB) + "</div>" : "") +
        '<div class="xi-card xi-care"><h3><i>5</i>' + T("Cuidado pastoral", "Pastoral care") + ' <em>' + T("Confidencial", "Confidential") + '</em></h3><p class="xi-nt">' + T("Solo el equipo de Cuidado pastoral podrá ver estas respuestas después de guardarlas. Pregunte con tacto; el pastor puede no contestar.", "Only the Pastoral care team will see these answers after saving. Ask gently; the pastor may choose not to answer.") + "</p>" + careH + "</div>" +
        '<div class="xi-card"><h3><i>6</i>' + T("Notas de la entrevista", "Interview notes") + "</h3>" + area("M", "notes", T("Impresiones generales, próximos pasos… (las ve el equipo de membresía)", "General impressions, next steps… (seen by the membership team)")) + "</div>" +
        '<div class="xi-save"><p class="ka-msg" id="xi-sm"></p><button class="ka-btn gold wide" id="xi-sgo">' + T("Guardar entrevista", "Save interview") + "</button></div>";
      box.innerHTML = html;
      function when() { box.querySelectorAll("[data-when]").forEach(function (el) { var p = el.dataset.when.split("="), cur = lk(p[0]), vals = p[1].split(","); var ok = Array.isArray(cur) ? cur.some(function (z) { return vals.indexOf(z) >= 0; }) : vals.indexOf(String(cur)) >= 0; el.hidden = !ok; }); }
      box.addEventListener("input", function (e) { var t = e.target; if (!t.dataset.k) return; obj(t.dataset.src)[t.dataset.k] = t.type === "checkbox" ? t.checked : t.value; });
      box.addEventListener("change", function (e) { var t = e.target; if (t.type === "checkbox" && t.dataset.k) obj(t.dataset.src)[t.dataset.k] = t.checked; });
      box.addEventListener("click", function (e) {
        var b = e.target.closest(".xi-bt button"); if (!b) return;
        var g = b.parentNode, o = obj(g.dataset.src), k = g.dataset.k, val = b.dataset.v;
        if (g.dataset.multi) { var arr = Array.isArray(o[k]) ? o[k] : (o[k] = []), i = arr.indexOf(val); if (i < 0 && g.dataset.max && arr.length >= +g.dataset.max) return; if (i >= 0) arr.splice(i, 1); else arr.push(val); b.classList.toggle("on", i < 0); }
        else { if (String(o[k]) === val) { delete o[k]; b.classList.remove("on"); } else { o[k] = /^\d$/.test(val) && (g.dataset.src === "C" || g.dataset.num) ? +val : val; g.querySelectorAll("button").forEach(function (z) { z.classList.toggle("on", z === b); }); } }
        when();
      });
      when();
      $("xi-sgo").onclick = async function () {
        var b = this, m = $("xi-sm"); b.disabled = true; m.className = "ka-msg"; m.textContent = T("Guardando…", "Saving…");
        try {
          var p = { meta: M, refs: R }; if (careEdit) p.care = C;
          var s1 = await c.rpc("staff_interview_save", { p_id: x.id || id, p: p }); if (s1.error) throw s1.error;
          if (hasEx) { var s2 = await c.rpc("staff_interview_extra_save", { p_id: x.id || id, p_a: XA, p_b: XB }); if (s2.error) throw s2.error; }
          xfToast(T("Entrevista guardada.", "Interview saved.")); xiLoad(true); KGO("/app/team/entrevistas");
        } catch (er) { b.disabled = false; m.className = "ka-msg err"; m.textContent = (er && er.message) || T("No se pudo guardar.", "Couldn't save."); }
      };
    } catch (e) { box.innerHTML = '<div class="ka-card"><h3>' + T("No pudimos cargar la entrevista", "We couldn't load the interview") + "</h3><p>" + esc((e && e.message) || "") + "</p></div>"; }
  }

  /* ---------- Concierge: el pastor pide ayuda, el equipo da seguimiento ---------- */
  var CCI = {
    mentor: '<circle cx="9" cy="7" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 5.6M18.5 14.4c1.5.9 2.5 2.9 2.5 5.6"/>',
    admin: '<path d="M9 3h6l1 3h4v15H4V6h4z"/><path d="M9 11h6M9 15h4"/>',
    leader: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5M22 9v6"/>',
    prayer: '<path d="M12 21.5c3.9 0 6.8-2.6 6.8-6.4 0-3-1.9-5.2-3.5-6.9-.4 1.7-1.4 2.9-2.5 3.3.4-3.3-1-6.4-3.7-8.5.2 3.1-1.4 5.1-2.9 7.1-1.2 1.6-1.9 3.2-1.9 5 0 3.8 2.9 6.4 7.7 6.4z"/><path d="M12 21.5c-1.7 0-3-1.2-3-2.9 0-1.6 1.3-2.7 2.2-3.8.3 1 .9 1.6 1.6 1.8.2-.9.1-1.8-.2-2.7 1.4 1.1 2.4 2.7 2.4 4.6 0 1.8-1.3 3-3 3z"/>',
    care: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    visit: '<path d="M12 2.5v4M10 4.5h4"/><path d="M5 21V11l7-4.5 7 4.5v10"/><path d="M3 21h18M10 21v-4.5a2 2 0 0 1 4 0V21"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4.5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    bellsvc: '<path d="M3.5 17.5h17M5 17.5a7 7 0 0 1 14 0"/><path d="M12 10.5V8.5M10 8.5h4M2.5 20.5h19"/>'
  };
  function cci(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (CCI[k] || CCI.chat) + "</svg>"; }
  function KINDS() {
    return [
      ["mentor", T("Pastor mentor", "Pastor mentor"), T("Le conectamos con un pastor con experiencia que le acompañe.", "We connect you with an experienced pastor to walk with you.")],
      ["admin", T("Orientación administrativa", "Administrative guidance"), T("Non-profit, impuestos, seguros y temas legales: le orientamos.", "Non-profit, taxes, insurance and legal topics: we guide you.")],
      ["leader", T("Desarrollo de liderazgo", "Leadership development"), T("Instituto Morphē y talleres para su iglesia.", "Instituto Morphē and workshops for your church.")],
      ["prayer", T("Oración", "Prayer"), T("Comparta su petición y el equipo orará por usted.", "Share your request and the team will pray for you.")],
      ["care", T("Cuidado pastoral", "Pastoral care"), T("Confidencial. Solo lo ve el equipo de cuidado pastoral.", "Confidential. Only the pastoral care team sees it.")],
      ["visit", T("Visita a la iglesia", "Church visit"), T("El equipo de KAI le visita en un servicio de su iglesia.", "The KAI team visits your church at one of your services.")]
    ];
  }
  function LEADT() {
    return [["morphe", "Instituto Morphē", T("Formación para pastores y líderes.", "Training for pastors and leaders."), "https://institutomorphe.org"],
      ["talleres", T("Talleres para la iglesia", "Workshops for your church"), T("Capacitación para sus líderes y su congregación.", "Training for your leaders and congregation."), ""]];
  }
  function kindName(k) { var x = KINDS().filter(function (r) { return r[0] === k; })[0]; return x ? x[1] : k; }
  function ccSt(s) { return s === "done" ? T("Resuelta", "Resolved") : s === "progress" ? T("En proceso", "In progress") : T("Recibida", "Received"); }
  function ccStTeam(s) { return s === "done" ? T("Resuelta", "Resolved") : s === "progress" ? T("En proceso", "In progress") : T("Nueva", "New"); }
  function contactName(c) { return c === "phone" ? T("Llamada", "Phone call") : c === "text" ? T("Mensaje de texto", "Text message") : c === "email" ? T("Correo", "Email") : T("Por la app", "In the app"); }
  function helpPath() {
    var m = location.pathname.match(/^\/app\/help\/(?:new\/([a-z]+)|(\d+))/);
    return { kind: m && m[1] || "", id: m && m[2] ? +m[2] : 0 };
  }
  function teamCCId() { var m = location.pathname.match(/^\/app\/team\/cc\/(\d+)/); return m ? +m[1] : 0; }
  function kick() { try { sb().functions.invoke("kai-push?kick=1", { body: {} }); } catch (x) {} }
  function ccErr(e) {
    var m = String((e && e.message) || e || "");
    if (/members_only/.test(m)) return T("El Concierge es para miembros activos de KAI.", "Concierge is for active KAI members.");
    if (/phone_required/.test(m)) return T("Escriba un teléfono de 10 dígitos para llamarle o escribirle.", "Enter a 10-digit phone number so we can call or text you.");
    if (/body_required/.test(m)) return T("Cuéntenos un poco más en el mensaje.", "Tell us a little more in the message.");
    if (/too_many_open/.test(m)) return T("Ya tiene 5 peticiones abiertas. El equipo le responderá pronto.", "You already have 5 open requests. The team will answer soon.");
    return T("No se pudo enviar. Revise su internet e intente de nuevo.", "Couldn't send. Check your internet and try again.");
  }
  async function loadCC() {
    try { var r = await sb().rpc("cc_mine"); if (r.error) throw r.error; A.cc = r.data; } catch (e) { A.cc = A.cc || { rows: [], unread: 0, allowed: false, off: true }; }
    if (!A.quiet && (A.st === "in" || A.st === "none")) paint();
  }
  async function loadCCOne(id) {
    if (A.ccBusy === "m" + id) return; A.ccBusy = "m" + id;
    try { var r = await sb().rpc("cc_get", { p_id: id }); if (r.error) throw r.error; A.ccOne = r.data; } catch (e) { A.ccOne = { id: id, err: true }; }
    A.ccBusy = null;
    if (A.cc && A.cc.rows) A.cc.rows.forEach(function (x) { if (x.id === id && x.unread) { x.unread = false; A.cc.unread = Math.max(0, (A.cc.unread || 0) - 1); } });
    paint(); setBadge();
  }
  function ccCardHome() {
    var n = A.cc && A.cc.unread;
    return '<a class="ka-cc" href="/app/help"><i class="sh"></i><span class="ic">' + cci("bellsvc") + (n ? '<i class="ka-bdg">' + n + "</i>" : "") + '</span><span class="tx"><small>Concierge KAI</small><b>' + T("¿En qué le podemos ayudar?", "How can we help you?") + "</b><em>" +
      T("Un equipo de pastores, a su servicio", "A team of pastors, at your service") + '</em></span><span class="ch">' + cci("chev") + "</span></a>";
  }
  function ccSteps(s) {
    var i = s === "done" ? 2 : s === "progress" ? 1 : 0;
    return '<div class="cc-trk">' + [T("Recibida", "Received"), T("En proceso", "In progress"), T("Resuelta", "Resolved")].map(function (t, j) {
      return '<span class="' + (j < i ? "cc-s-ok" : j === i ? "cc-s-now" : "") + '"><i>' + (j < i || (j === i && i === 2) ? "✓" : "") + "</i>" + t + "</span>"; }).join("") + "</div>";
  }
  function helpHTML() {
    var p = helpPath();
    if (p.id) return ccThreadHTML(p.id);
    if (p.kind === "visit") return visitFormHTML();
    if (p.kind) return ccFormHTML(p.kind);
    var nm = firstName((A.m && A.m.full_name) || myName());
    var h = '<div class="ka-hero cc-hero">' + rings() + '<i class="glow"></i><div class="hb"><img class="lw" src="images/app-logo-h.png" alt="Kingdom Alliance International"></div>' +
      '<div class="cc-emb">' + cci("bellsvc") + "</div><small>Concierge KAI</small><h1>" + (nm ? T("¿En qué le servimos, ", "How can we serve you, ") + esc(nm) + "?" : T("¿En qué le servimos?", "How can we serve you?")) + "</h1><p>" +
      T("Un equipo de pastores listo para acompañarle. Escríbanos y alguien le dará seguimiento personal.", "A team of pastors ready to walk with you. Write to us and someone will follow up personally.") + "</p></div>";
    if (!A.cc) return h + '<div class="ka-load"><div class="ka-sp"></div></div>';
    if (!A.cc.allowed) return h + '<div class="ka-card cc-lock"><span class="ic">' + cci("lock") + "</span><h3>" + T("Un beneficio para miembros", "A member benefit") + "</h3><p>" +
      T("El Concierge se activa cuando su membresía está activa. Si su solicitud está en proceso, vea en qué paso va.", "Concierge turns on once your membership is active. If your application is in progress, see which step you're on.") +
      '</p><a class="ka-btn tc wide" href="/app/profile">' + T("Ver mis pasos", "See my steps") + "</a></div>";
    var rows = A.cc.rows || [], open = rows.filter(function (r) { return r.status !== "done"; });
    if (open.length) {
      h += '<div class="ka-sec">' + T("En curso", "In progress") + '</div><div class="cc-list">' + open.map(ccRowM).join("") + "</div>";
    } else {
      h += '<div class="cc-how"><div><i>1</i><b>' + T("Escriba", "Write") + "</b><span>" + T("Cuéntenos qué necesita", "Tell us what you need") + '</span></div><div><i>2</i><b>' + T("Asignamos", "We assign") + "</b><span>" +
        T("Alguien del equipo", "Someone from the team") + '</span></div><div><i>3</i><b>' + T("Acompañamos", "We follow up") + "</b><span>" + T("Aquí en la app", "Right here in the app") + "</span></div></div>";
    }
    var K = KINDS();
    var vOpen = rows.filter(function (r) { return r.kind === "visit" && r.status !== "done"; })[0];
    h += '<a class="cc-vis" href="' + (vOpen ? "/app/help/" + vOpen.id : "/app/help/new/visit") + '"><i class="o1"></i><span class="gi">' + cci("visit") + '</span><span class="tx"><em>' + T("Nuevo", "New") + "</em><b>" + T("Quiero que me visiten en mi iglesia", "I'd like a visit to my church") + "</b><small>" +
      (vOpen ? T("Tiene una visita en curso. Toque para verla.", "You have a visit in progress. Tap to see it.") : T("Escoja dos fechas y el equipo de KAI le acompaña en un servicio.", "Pick two dates and the KAI team joins you at a service.")) + '</small></span><span class="cc-ar">' + cci("arrow") + "</span></a>";
    h += '<div class="ka-sec">' + T("¿Qué necesita?", "What do you need?") + '</div><div class="cc-grid">' + K.slice(0, 4).map(function (k, i) {
      return '<a class="cc-t k-' + k[0] + '" href="/app/help/new/' + k[0] + '" style="--i:' + i + '"><span class="gi">' + cci(k[0]) + "</span><b>" + k[1] + "</b><small>" + k[2] + '</small><span class="cc-ar">' + cci("arrow") + "</span></a>";
    }).join("") + "</div>";
    var c = K[4];
    h += '<a class="cc-care" href="/app/help/new/care"><span class="gi">' + cci("care") + '</span><span class="tx"><em>' + cci("lock") + T("Confidencial", "Confidential") + "</em><b>" + c[1] + "</b><small>" +
      T("Si está pasando por un momento difícil, no está solo. Solo el equipo de cuidado pastoral lo verá.", "If you're going through a hard time, you're not alone. Only the pastoral care team will see it.") + '</small></span><span class="cc-ar">' + cci("arrow") + "</span></a>";
    var done = rows.filter(function (r) { return r.status === "done"; });
    if (done.length) h += '<div class="ka-sec">' + T("Resueltas", "Resolved") + '</div><div class="cc-list">' + done.map(ccRowM).join("") + "</div>";
    return h;
  }
  function ccRowM(r) {
    return '<a class="cc-r k-' + r.kind + (r.unread ? " new" : "") + '" href="/app/help/' + r.id + '"><span class="gi gi-sm">' + cci(r.kind) + '</span><span class="tx"><b>' + esc(kindName(r.kind)) + '</b><small>' + esc(r.last || "") + "</small><em>" +
      '<i class="cc-st s-' + r.status + '">' + ccSt(r.status) + "</i>" + (r.who ? esc(r.who) + " · " : "") + esc(agoT(r.updated_at)) + "</em></span>" + (r.unread ? '<i class="dot"></i>' : "") + "</a>";
  }
  function ccBand(kind, title, sub, back, extra) {
    return '<div class="cc-band k-' + kind + '"><i class="o1"></i><i class="o2"></i><a class="ka-evback" href="' + back + '">' + svg("back") + "Concierge</a>" +
      '<div class="cc-in"><span class="gi gi-lg">' + cci(kind) + "</span><h1>" + title + "</h1>" + (sub ? "<p>" + sub + "</p>" : "") + (extra || "") + "</div></div>";
  }
  function ccFormHTML(kind) {
    var k = KINDS().filter(function (x) { return x[0] === kind; })[0];
    if (!k) { setTimeout(function () { KGO("/app/help", true); }, 0); return ""; }
    var f = A.ccForm && A.ccForm.kind === kind ? A.ccForm : (A.ccForm = { kind: kind, contact: "app", phone: (A.m && A.m.phone) || "", body: "" });
    var ph = { mentor: T("Ej. Soy pastor desde hace dos años y me gustaría alguien con experiencia que me acompañe…", "E.g. I've been a pastor for two years and would like someone experienced to walk with me…"),
      admin: T("Ej. Queremos registrar la iglesia como non-profit y no sabemos por dónde empezar…", "E.g. We want to register the church as a non-profit and don't know where to start…"),
      leader: T("Ej. Me interesa Instituto Morphē / un taller de liderazgo para mis líderes…", "E.g. I'm interested in Instituto Morphē / a leadership workshop for my leaders…"),
      prayer: T("Escriba su petición de oración…", "Write your prayer request…"),
      care: T("Cuéntenos con confianza lo que está viviendo…", "Tell us, in confidence, what you're going through…") }[kind];
    var h = ccBand(kind, k[1], kind === "care" ? T("Le acompañamos en lo que está viviendo.", "We walk with you in what you're going through.") : k[2], "/app/help");
    h += '<div class="cc-sheet">';
    if (kind === "admin") h += '<p class="cc-note">' + T("Ofrecemos orientación general y le referimos a recursos confiables. KAI no brinda asesoría legal, fiscal ni financiera; para decisiones en esas áreas, consulte a un profesional con licencia.", "We offer general guidance and point you to trusted resources. KAI does not provide legal, tax, or financial advice; for decisions in those areas, please consult a licensed professional.") + "</p>";
    if (kind === "care") h += '<p class="cc-note conf">' + cci("lock") + T("Confidencial: solo lo verá el equipo de cuidado pastoral. Las notificaciones no muestran su mensaje.", "Confidential: only the pastoral care team will see it. Notifications never show your message.") + "</p>";
    if (kind === "leader") {
      var tp = f.topics || (f.topics = []);
      h += '<div class="cc-lb">' + T("¿Qué le interesa? · Puede escoger las dos", "What interests you? · You can choose both") + '</div><div class="cc-top2">' + LEADT().map(function (o) {
        var on = tp.indexOf(o[0]) >= 0;
        return '<div class="cc-opt' + (on ? " on" : "") + '"><button data-a="cctop" data-v="' + o[0] + '" aria-pressed="' + on + '"><span class="cc-ck">' + (on ? "✓" : "") + "</span><span><b>" + o[1] + "</b><small>" + o[2] + "</small></span></button>" +
          (o[3] ? '<a class="cc-ext" href="' + o[3] + '" target="_blank" rel="noopener" data-a="ccext">' + T("Conocer el Instituto", "About the Institute") + " ↗</a>" : "") + "</div>";
      }).join("") + "</div>";
    }
    h += '<label class="cc-lb" for="cc-b">' + (kind === "leader" ? T("Mensaje (opcional)", "Message (optional)") : T("Su mensaje", "Your message")) + '</label><textarea class="cc-ta" id="cc-b" rows="6" maxlength="2000" placeholder="' + esc(ph) + '">' + esc(f.body || "") + "</textarea>";
    h += '<div class="cc-lb">' + T("¿Cómo prefiere que le contactemos?", "How would you like us to reach you?") + '</div><div class="cc-con">' +
      [["app", "chat"], ["phone", "phone"], ["text", "msg"], ["email", "mail"]].map(function (c) { return '<button data-a="cccon" data-v="' + c[0] + '" class="' + (f.contact === c[0] ? "on" : "") + '">' + cci(c[1]) + (c[0] === "text" ? T("Texto", "Text") : contactName(c[0])) + "</button>"; }).join("") + "</div>";
    if (f.contact === "phone" || f.contact === "text") h += '<input class="cc-ta cc-ph" id="cc-ph" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(f.phone || "") + '" placeholder="' + T("Su teléfono · 123-456-7890", "Your phone · 123-456-7890") + '">';
    h += '<p class="ka-msg" id="cc-m"></p><button class="cc-send k-' + kind + '" data-a="ccnew">' + T("Enviar al equipo", "Send to the team") + cci("arrow") + "</button>";
    h += '<p class="cc-help">' + T("Le avisamos en la app cuando el equipo responda.", "We'll let you know in the app when the team answers.") + "</p></div>";
    return h;
  }
  function bubbles(msgs, teamView) {
    return '<div class="cc-th">' + (msgs || []).map(function (m) {
      var mineSide = teamView ? m.team : !m.team, av = m.team && !mineSide && m.by ? '<span class="av">' + esc(String(m.by).charAt(0)) + "</span>" : "";
      return '<div class="cc-row' + (mineSide ? " me" : "") + (m.internal ? " int" : "") + '">' + av + '<div class="cc-b' + (mineSide ? " me" : "") + (m.internal ? " int" : "") + '">' + (m.internal ? '<span class="cc-tg">' + cci("lock") + T("Nota interna · el pastor no la ve", "Internal note · the pastor doesn't see it") + "</span>" : "") +
        "<p>" + esc(m.body).replace(/\n/g, "<br>") + '</p><small>' + (m.by ? esc(m.by) + " · " : "") + esc(agoT(m.at)) + "</small></div></div>";
    }).join("") + "</div>";
  }
  function ccThreadHTML(id) {
    var d = A.ccOne;
    if (!d || d.id !== id) { loadCCOne(id); return '<div class="kn-top"><a href="/app/help" class="bk">' + svg("back") + 'Concierge</a></div><div class="ka-load"><div class="ka-sp"></div></div>'; }
    if (d.err) return '<div class="kn-top"><a href="/app/help" class="bk">' + svg("back") + "Concierge</a></div>" + emptyHTML("bell", T("No encontramos esta petición", "We couldn't find this request"), T("Vuelva a Concierge e intente de nuevo.", "Go back to Concierge and try again."));
    if (d.kind === "visit") return visitThreadHTML(d);
    var h = ccBand(d.kind, esc(kindName(d.kind)), d.who ? T("Le atiende ", "With ") + "<b>" + esc(d.who) + "</b>" : T("El equipo de KAI ya recibió su petición", "The KAI team has received your request"), "/app/help", ccSteps(d.status));
    h += '<div class="cc-chat">' + bubbles(d.msgs, false);
    if (!d.msgs.some(function (m) { return m.team; })) h += '<div class="cc-wait"><span class="dots"><i></i><i></i><i></i></span>' + T("El equipo está revisando su petición. Le avisaremos aquí cuando respondan.", "The team is reviewing your request. We'll let you know here when they answer.") + "</div>";
    h += '<div class="cc-reply"><textarea class="cc-ta" id="cc-r" rows="1" maxlength="2000" placeholder="' + T("Escriba un mensaje…", "Write a message…") + '"></textarea><button class="cc-go k-' + d.kind + '" data-a="ccrep" data-id="' + d.id + '" aria-label="' + T("Enviar", "Send") + '">' + svg("send") + "</button></div><p class=\"ka-msg\" id=\"cc-m\"></p>";
    if (d.status === "done") h += '<p class="cc-help">' + T("Esta petición quedó resuelta. Si escribe de nuevo, se vuelve a abrir.", "This request was resolved. Writing again reopens it.") + "</p>";
    return h + "</div>";
  }
  function ccSuccess(kind, id) {
    var old = $("cc-ok"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "cc-ok"; d.className = "cc-ok k-" + kind;
    d.innerHTML = '<div class="pn"><div class="ring"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div><h2>' + T("¡Recibido!", "Received!") + "</h2><p>" +
      (kind === "care" ? T("Su petición llegó, de forma confidencial, al equipo de cuidado pastoral. Le avisaremos cuando le respondan.", "Your request reached the pastoral care team confidentially. We'll let you know when they answer.")
        : T("Su petición llegó al equipo de KAI. Le avisaremos aquí cuando le respondan.", "Your request reached the KAI team. We'll let you know here when they answer.")) +
      '</p><button class="cc-okb" data-x="1">' + T("Ver mi conversación", "See my conversation") + "</button></div>";
    document.body.appendChild(d);
    requestAnimationFrame(function () { d.classList.add("show"); });
    d.addEventListener("click", function (e) { if (e.target.dataset.x || e.target === d) { d.classList.remove("show"); setTimeout(function () { d.remove(); }, 250); } });
  }

  /* ---------- Visitas a la iglesia (Concierge) ---------- */
  var VDAYS = [["sun", "Dom", "Sun"], ["mon", "Lun", "Mon"], ["tue", "Mar", "Tue"], ["wed", "Mié", "Wed"], ["thu", "Jue", "Thu"], ["fri", "Vie", "Fri"], ["sat", "Sáb", "Sat"]];
  var VCOUNTRY = [["US", "Estados Unidos", "United States"], ["MX", "México", "Mexico"], ["GT", "Guatemala", "Guatemala"], ["SV", "El Salvador", "El Salvador"], ["HN", "Honduras", "Honduras"], ["NI", "Nicaragua", "Nicaragua"],
    ["CR", "Costa Rica", "Costa Rica"], ["PA", "Panamá", "Panama"], ["CO", "Colombia", "Colombia"], ["VE", "Venezuela", "Venezuela"], ["PE", "Perú", "Peru"], ["EC", "Ecuador", "Ecuador"], ["CL", "Chile", "Chile"],
    ["AR", "Argentina", "Argentina"], ["DO", "República Dominicana", "Dominican Republic"], ["PR", "Puerto Rico", "Puerto Rico"], ["CU", "Cuba", "Cuba"], ["CA", "Canadá", "Canada"], ["ES", "España", "Spain"]];
  function dayName(d) { var x = VDAYS.filter(function (r) { return r[0] === d; })[0]; return x ? x[L_() === "es" ? 1 : 2] : d; }
  function svcText(svc) {
    var by = {}; (svc || []).forEach(function (s) { if (s && s.t) (by[s.d] = by[s.d] || []).push(s.t); });
    return VDAYS.filter(function (d) { return by[d[0]]; }).map(function (d) { return dayName(d[0]) + " " + by[d[0]].join(", "); }).join(" · ");
  }
  function addrText(c) {
    c = c || {}; var co = c.country && c.country !== "US" ? (VCOUNTRY.filter(function (x) { return x[0] === c.country; })[0] || [0, c.country, c.country])[L_() === "es" ? 1 : 2] : "";
    return [c.street, c.city, [c.state, c.zip].filter(Boolean).join(" "), co].filter(Boolean).join(", ");
  }
  function whenText(w) {
    if (!w || !w.date) return "";
    var d = new Date(w.date + "T12:00:00");
    return cap(d.toLocaleDateString(L_() === "es" ? "es-MX" : "en-US", { weekday: "long", day: "numeric", month: "long" })) + (w.time ? " · " + w.time : "");
  }
  function vTimes(svc) {
    var seen = {}, out = [];
    (svc || []).forEach(function (s) { if (s.t && !seen[s.t]) { seen[s.t] = 1; out.push(s.t); } });
    var all = []; for (var h = 6; h <= 21; h++) [0, 30].forEach(function (mi) { var hh = h % 12 || 12; all.push(hh + ":" + (mi ? "30" : "00") + " " + (h < 12 ? "AM" : "PM")); });
    return { mine: out, all: all };
  }
  function timeSel(id, val, svc) {
    var t = vTimes(svc), o = '<option value="">' + T("Hora…", "Time…") + "</option>";
    if (t.mine.length) o += '<optgroup label="' + T("Sus horarios", "Your service times") + '">' + t.mine.map(function (x) { return '<option' + (x === val ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</optgroup>";
    o += '<optgroup label="' + T("Otra hora", "Other time") + '">' + t.all.filter(function (x) { return t.mine.indexOf(x) < 0; }).map(function (x) { return '<option' + (x === val ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</optgroup>";
    return '<select class="vz-in" id="' + id + '">' + o + "</select>";
  }
  function todayISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function whenEdit(p, w, svc) {
    w = w || {};
    return '<div class="vz-two"><input class="vz-in" type="date" id="' + p + '-d" min="' + todayISO() + '" value="' + esc(w.date || "") + '">' + timeSel(p + "-t", w.time || "", svc) + "</div>";
  }
  function readWhen(p) { var d = $(p + "-d"), t = $(p + "-t"); if (!d) return null; return d.value ? { date: d.value, time: t ? t.value : "" } : null; }
  function churchView(c) {
    c = c || {}; var a = addrText(c);
    return '<div class="vz-addr">' + (c.name ? "<b>" + esc(c.name) + "</b>" : "") + "<span>" + (a ? esc(a) : '<em>' + T("Falta la dirección", "Address missing") + "</em>") + "</span></div>";
  }
  function churchEdit(c) {
    c = c || {};
    return '<div class="vz-form"><label>' + T("Nombre de la iglesia", "Church name") + '</label><input class="vz-in" id="vzc-n" value="' + esc(c.name || "") + '" autocomplete="organization">' +
      "<label>" + T("Dirección", "Street address") + '</label><input class="vz-in" id="vzc-st" value="' + esc(c.street || "") + '" autocomplete="street-address">' +
      '<div class="vz-three"><div><label>' + T("Ciudad", "City") + '</label><input class="vz-in" id="vzc-ci" value="' + esc(c.city || "") + '"></div><div><label>' + T("Estado", "State") + '</label><input class="vz-in" id="vzc-sa" value="' + esc(c.state || "") + '"></div><div><label>' + T("Código postal", "ZIP") + '</label><input class="vz-in" id="vzc-zp" inputmode="numeric" value="' + esc(c.zip || "") + '"></div></div>' +
      "<label>" + T("País", "Country") + '</label><select class="vz-in" id="vzc-co">' + VCOUNTRY.map(function (x) { return '<option value="' + x[0] + '"' + ((c.country || "US") === x[0] ? " selected" : "") + ">" + x[L_() === "es" ? 1 : 2] + "</option>"; }).join("") + "</select></div>";
  }
  function readChurch(prev) {
    if (!$("vzc-st")) return prev;
    return { name: $("vzc-n").value.trim(), street: $("vzc-st").value.trim(), city: $("vzc-ci").value.trim(), state: $("vzc-sa").value.trim(), zip: $("vzc-zp").value.trim(), country: $("vzc-co").value };
  }
  function svcView(svc) {
    return (svc && svc.length) ? '<div class="vz-svc">' + VDAYS.map(function (d) { return (svc || []).filter(function (s) { return s.d === d[0]; }).map(function (s) { return "<span><b>" + dayName(s.d) + "</b> " + esc(s.t) + "</span>"; }).join(""); }).join("") + "</div>"
      : '<p class="vz-miss">' + T("Aún no tenemos sus horarios de servicio.", "We don't have your service times yet.") + "</p>";
  }
  function svcEdit(svc) {
    var rows = (svc && svc.length ? svc : [{ d: "sun", t: "" }]);
    return '<div class="vz-rows">' + rows.map(function (s, i) {
      return '<div class="vz-row"><select class="vz-in" id="vzs-d' + i + '">' + VDAYS.map(function (d) { return '<option value="' + d[0] + '"' + (s.d === d[0] ? " selected" : "") + ">" + dayName(d[0]) + "</option>"; }).join("") + "</select>" +
        timeSel("vzs-t" + i, s.t || "", []) + '<button type="button" class="vz-x" data-a="vzsdel" data-n="' + i + '" aria-label="' + T("Quitar", "Remove") + '">×</button></div>';
    }).join("") + '<button type="button" class="vz-add" data-a="vzsadd">+ ' + T("Agregar horario", "Add a service time") + "</button></div>";
  }
  function readSvc(prev) {
    if (!$("vzs-d0")) return prev;
    var out = []; for (var i = 0; $("vzs-d" + i); i++) out.push({ d: $("vzs-d" + i).value, t: $("vzs-t" + i).value });
    return out;
  }
  function vzSync(S) {
    if (!S) return;
    S.church = readChurch(S.church); S.svc = readSvc(S.svc);
    var w1 = readWhen("vzw1"), w2 = readWhen("vzw2"); if ($("vzw1-d")) S.d1 = w1; if ($("vzw2-d")) S.d2 = w2;
    if ($("vzd0-d")) { S.dates = []; for (var i = 0; $("vzd" + i + "-d"); i++) S.dates.push(readWhen("vzd" + i) || {}); }
    var b = $("vzb"); if (b) S.body = b.value; var su = $("vzsum"); if (su) S.sum = su.value;
  }
  function vSteps(v) {
    var st = v.status, i = st === "done" ? 2 : st === "confirmed" ? 1 : 0;
    if (st === "cancelled") return '<div class="cc-trk"><span class="cc-s-now">' + T("Cancelada", "Cancelled") + "</span></div>";
    return '<div class="cc-trk">' + [T("Solicitada", "Requested"), T("Confirmada", "Confirmed"), T("Realizada", "Done")].map(function (t, j) {
      return '<span class="' + (j < i ? "cc-s-ok" : j === i ? "cc-s-now" : "") + '"><i></i>' + t + "</span>"; }).join("") + "</div>";
  }
  function vKV(k, val) { return val ? '<div class="vz-kv"><i>' + k + "</i><span>" + val + "</span></div>" : ""; }
  function vMsg(id) { return '<p class="ka-msg" id="' + (id || "vz-m") + '"></p>'; }
  function vErr(e) {
    var m = String((e && e.message) || e || "");
    if (/address_required/.test(m)) return T("Escriba la dirección y la ciudad de su iglesia.", "Enter your church's street address and city.");
    if (/svc_required/.test(m)) return T("Agregue al menos un horario de servicio.", "Add at least one service time.");
    if (/date_past/.test(m)) return T("La fecha ya pasó. Escoja una fecha futura.", "That date has passed. Choose a future date.");
    if (/date_required/.test(m)) return T("Escoja una fecha.", "Choose a date.");
    if (/team_required/.test(m)) return T("Escoja quién va.", "Choose who is going.");
    if (/visit_open/.test(m)) return T("Ya hay una visita en curso. Ábrala desde Concierge.", "There's already a visit in progress. Open it from Concierge.");
    if (/visit_closed/.test(m)) return T("Esta visita ya se cerró.", "This visit is already closed.");
    if (/waiting_pastor/.test(m)) return T("Estamos esperando la respuesta del pastor.", "We're waiting for the pastor's answer.");
    if (/members_only/.test(m)) return T("Las visitas son para miembros activos de KAI.", "Visits are for active KAI members.");
    if (/not_found/.test(m)) return T("No encontramos esta visita. El enlace pudo haber vencido.", "We couldn't find this visit. The link may have expired.");
    return T("No se pudo guardar. Revise su internet e intente de nuevo.", "Couldn't save. Check your internet and try again.");
  }
  function vBad(t, id) { var m = $(id || "vz-m"); if (m) { m.textContent = t; m.className = "ka-msg err"; m.scrollIntoView({ block: "center", behavior: "smooth" }); } }

  /* El pastor pide la visita */
  async function loadVInfo() {
    if (A.vzBusy) return; A.vzBusy = 1;
    try { var r = await sb().rpc("cc_visit_info"); if (r.error) throw r.error; var d = r.data || {};
      A.vz = { church: d.church || {}, svc: d.svc || [], editC: !(d.church && d.church.street), editS: !(d.svc && d.svc.length), allowed: d.allowed, loaded: 1, d1: null, d2: null, body: "" };
    } catch (e) { A.vz = { church: {}, svc: [], editC: true, editS: true, loaded: 1, err: 1 }; }
    A.vzBusy = 0; paint();
  }
  function visitFormHTML() {
    var S = A.vz;
    var h = ccBand("visit", T("Quiero que me visiten en mi iglesia", "I'd like a visit to my church"), T("Confirme sus datos y díganos qué fechas le funcionan.", "Confirm your details and tell us which dates work for you."), "/app/help");
    if (!S || !S.loaded) { loadVInfo(); return h + '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    A.vzCur = S;
    h += '<div class="vz-wrap">';
    h += '<div class="vz-card"><p class="vz-lb">' + T("Su iglesia", "Your church") + (S.editC ? "" : ' <button class="vz-lk" data-a="vzeditc">' + T("Corregir", "Edit") + "</button>") + "</p>" + (S.editC ? churchEdit(S.church) : churchView(S.church)) + "</div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Horarios de servicio", "Service times") + (S.editS ? "" : ' <button class="vz-lk" data-a="vzedits">' + T("Corregir", "Edit") + "</button>") + "</p>" + (S.editS ? svcEdit(S.svc) : svcView(S.svc)) + "</div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Fecha principal", "First choice") + "</p>" + whenEdit("vzw1", S.d1, S.svc) +
      '<p class="vz-lb" style="margin-top:14px">' + T("Fecha alternativa", "Second choice") + "</p>" + whenEdit("vzw2", S.d2, S.svc) +
      '<p class="vz-note">' + T("Escoja la hora de entre sus horarios de servicio.", "Pick the time from your service times.") + "</p></div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Mensaje (opcional)", "Message (optional)") + '</p><textarea class="cc-ta" id="vzb" rows="3" maxlength="1500" placeholder="' + T("Ej. Tenemos aniversario y nos encantaría que nos acompañaran…", "E.g. It's our anniversary and we'd love for you to join us…") + '">' + esc(S.body || "") + "</textarea></div>";
    h += vMsg() + '<button class="cc-send k-visit" data-a="vzsend">' + T("Pedir visita", "Request a visit") + cci("arrow") + "</button>";
    h += '<p class="cc-help">' + T("Al equipo le llega un aviso y le responde aquí y por correo.", "The team gets a notice and answers you here and by email.") + "</p></div>";
    return h;
  }

  /* Hilo de la visita (app del pastor y página del correo) */
  function visitCard(v, pub) {
    var S = A.vzT || (A.vzT = {}); A.vzCur = S;
    if (S.vid !== (v._id || 0)) { A.vzT = S = { vid: v._id || 0, pick: 0, mode: null, church: v.church || {}, svc: v.svc || [], dates: [{}, {}], body: "" }; A.vzCur = S; }
    var who = (v.team_names || []).join(", "), h = "";
    if (S.mode === "fix") {
      h += '<div class="vz-card"><p class="vz-lb">' + T("Su iglesia", "Your church") + "</p>" + churchEdit(S.church) + '</div><div class="vz-card"><p class="vz-lb">' + T("Horarios de servicio", "Service times") + "</p>" + svcEdit(S.svc) + "</div>" +
        vMsg() + '<button class="cc-send k-visit" data-a="vzfix">' + T("Guardar cambios", "Save changes") + '</button><button class="vz-btn line" data-a="vzmode" data-v="">' + T("Cancelar", "Cancel") + "</button>";
      return h;
    }
    if (S.mode === "propose") {
      h += '<div class="vz-card"><p class="vz-lb">' + T("Fecha principal", "First choice") + "</p>" + whenEdit("vzd0", S.dates[0], S.svc) + '<p class="vz-lb" style="margin-top:14px">' + T("Fecha alternativa", "Second choice") + "</p>" + whenEdit("vzd1", S.dates[1], S.svc) +
        '<p class="vz-lb" style="margin-top:14px">' + T("Mensaje (opcional)", "Message (optional)") + '</p><textarea class="cc-ta" id="vzb" rows="2" maxlength="1500">' + esc(S.body || "") + "</textarea></div>" +
        vMsg() + '<button class="cc-send k-visit" data-a="vzprop">' + T("Enviar otra fecha", "Send another date") + '</button><button class="vz-btn line" data-a="vzmode" data-v="">' + T("Cancelar", "Cancel") + "</button>";
      return h;
    }
    var place = churchView(v.church) , svcT = svcText(v.svc);
    if (v.status === "requested" && v.wait === "pastor") {
      var ps = v.proposed || [];
      h += '<div class="vz-hi"><h3>' + T("Queremos visitarle", "We'd like to visit you") + " 🙌</h3>" +
        (ps.length > 1 ? '<p class="vz-lb">' + T("Escoja la fecha que le funcione", "Choose the date that works for you") + "</p>" : "") +
        '<div class="vz-opts">' + ps.map(function (w, i) { return '<button class="vz-opt' + (S.pick === i ? " on" : "") + '" data-a="vzpick" data-n="' + i + '"><span class="ck">' + (S.pick === i ? "✓" : "") + "</span>" + esc(whenText(w)) + "</button>"; }).join("") + "</div>" +
        vKV(T("Van", "Who"), esc(who)) + vKV(T("Dónde", "Where"), place) + vKV(T("Servicio", "Services"), esc(svcT)) +
        '<p class="vz-note">' + T("¿Están bien su dirección y sus horarios? Si no, corríjalos antes de confirmar.", "Are your address and service times right? If not, fix them before confirming.") + "</p>" +
        vMsg() + '<button class="cc-send k-visit" data-a="vzok">' + T("Confirmar visita", "Confirm visit") + '</button><button class="vz-btn line" data-a="vzmode" data-v="fix">' + T("Corregir dirección u horarios", "Fix address or service times") + '</button><button class="vz-btn line" data-a="vzmode" data-v="propose">' + T("Proponer otra fecha", "Suggest another date") + "</button></div>";
    } else if (v.status === "requested") {
      h += '<div class="vz-hi soft"><h3>' + T("Su solicitud", "Your request") + "</h3>" + vKV(T("Principal", "1st choice"), esc(whenText(v.d1))) + vKV(T("Alternativa", "2nd choice"), esc(whenText(v.d2))) + vKV(T("Dónde", "Where"), place) +
        '<div class="cc-wait"><span class="dots"><i></i><i></i><i></i></span>' + T("El equipo está revisando las fechas. Le avisaremos aquí y por correo.", "The team is reviewing the dates. We'll let you know here and by email.") + "</div>" +
        '<button class="vz-btn line" data-a="vzmode" data-v="fix">' + T("Corregir dirección u horarios", "Fix address or service times") + "</button></div>";
    } else if (v.status === "confirmed") {
      var w = v.when || {}, iso = w.date ? new Date(w.date + "T12:00:00") : null;
      h += '<div class="vz-hi ok"><h3>' + T("¡Visita confirmada!", "Visit confirmed!") + "</h3>" + vKV(T("Fecha", "Date"), "<b>" + esc(whenText(w)) + "</b>") + vKV(T("Van", "Who"), esc(who)) + vKV(T("Dónde", "Where"), place) +
        (iso ? '<a class="vz-btn line" data-ext="1" href="' + calUrl({ t: T("Visita del equipo de KAI", "KAI team visit"), s: iso, e: new Date(iso.getTime() + 2 * 36e5), l: addrText(v.church), d: who, id: "visit-" + (v._id || "") }) + '">' + cci("cal") + T("Agregar a mi calendario", "Add to my calendar") + "</a>" : "") +
        '<button class="vz-btn line" data-a="vzmode" data-v="propose">' + T("Necesito cambiar la fecha", "I need to change the date") + "</button></div>";
    } else if (v.status === "done") {
      h += '<div class="vz-hi ok"><h3>' + T("Visita realizada", "Visit completed") + "</h3><p>" + T("¡Gracias por recibirnos! Fue una bendición acompañarle.", "Thank you for welcoming us! It was a blessing to be with you.") + "</p>" + vKV(T("Fecha", "Date"), esc(whenText(v.when))) + "</div>";
    } else {
      h += '<div class="vz-hi soft"><h3>' + T("Visita cancelada", "Visit cancelled") + "</h3><p>" + T("Si desea, puede pedir una nueva desde el Concierge.", "If you'd like, you can request a new one from Concierge.") + "</p></div>";
    }
    return h;
  }
  function visitThreadHTML(d) {
    var v = Object.assign({ _id: d.id }, d.visit || {});
    var h = ccBand("visit", T("Visita a su iglesia", "Visit to your church"), d.who ? T("Le atiende ", "With ") + "<b>" + esc(d.who) + "</b>" : T("El equipo de KAI ya recibió su solicitud", "The KAI team has received your request"), "/app/help", vSteps(v));
    h += '<div class="vz-wrap">' + visitCard(v, false) + "</div>";
    h += '<div class="cc-chat"><div class="kc-sec">' + T("Conversación", "Conversation") + "</div>" + bubbles(d.msgs, false);
    h += '<div class="cc-reply"><textarea class="cc-ta" id="cc-r" rows="1" maxlength="2000" placeholder="' + T("Escriba un mensaje…", "Write a message…") + '"></textarea><button class="cc-go k-visit" data-a="ccrep" data-id="' + d.id + '" aria-label="' + T("Enviar", "Send") + '">' + svg("send") + '</button></div><p class="ka-msg" id="cc-m"></p></div>';
    return h;
  }
  async function vReply(action, extra) {
    var S = A.vzCur, P = A.vzP && A.vzP.on ? A.vzP : null;
    var args = Object.assign({ p_action: action, p_pick: S.pick || 0, p_dates: null, p_church: null, p_svc: null, p_body: (S.body || "").trim() || null }, extra || {});
    var r = P ? await sb().rpc("cc_visit_public_act", Object.assign({ p_token: P.token }, args)) : await sb().rpc("cc_visit_reply", Object.assign({ p_id: S.vid }, args));
    if (r.error) throw r.error;
    kick(); A.vzT = null;
    if (P) { P.data = null; loadVPublic(); } else { A.ccOne = null; loadCC(); paint(); }
  }

  /* Equipo: panel de la visita dentro del hilo */
  function visitTeamHTML(d) {
    var v = d.visit || {}, S = A.vzTm;
    if (!S || S.id !== d.id) { S = A.vzTm = { id: d.id, pick: 0, mode: null, team: (v.team || []).slice(), dates: [{}, {}, {}], body: "", sum: "" }; }
    A.vzCur = S;
    var who = (v.team_names || []).join(", "), svc = v.svc || [];
    var chips = function () { return '<div class="kc-chips vz-team">' + (d.all_team || []).map(function (p) { return '<button data-a="vztm" data-v="' + esc(p.email) + '" class="' + (S.team.indexOf(p.email) >= 0 ? "on" : "") + '">' + esc(p.name) + "</button>"; }).join("") + "</div>"; };
    var h = '<div class="vz-tcard"><div class="vz-th"><span class="gi gi-sm k-visit">' + cci("visit") + "</span><div><b>" + T("Visita a la iglesia", "Church visit") + "</b><small>" + (d.origin === "team" ? T("La pidió el equipo", "Requested by the team") : T("La pidió el pastor", "Requested by the pastor")) + "</small></div></div>" + vSteps(v).replace("cc-trk", "cc-trk vz-trk") +
      vKV(T("Dónde", "Where"), churchView(v.church)) + vKV(T("Servicio", "Services"), esc(svcText(svc)) || '<em class="vz-miss">' + T("Sin horarios", "No service times") + "</em>");
    if (S.mode === "propose") {
      h += '<p class="vz-lb">' + T("Proponer fechas al pastor (hasta 3)", "Suggest dates to the pastor (up to 3)") + "</p>" + [0, 1, 2].map(function (i) { return whenEdit("vzd" + i, S.dates[i], svc); }).join("") +
        '<p class="vz-lb">' + T("¿Quién iría?", "Who would go?") + "</p>" + chips() + '<p class="vz-lb">' + T("Mensaje al pastor (opcional)", "Message to the pastor (optional)") + '</p><textarea class="cc-ta" id="vzb" rows="2">' + esc(S.body) + "</textarea>" +
        vMsg() + '<button class="vz-btn navy" data-a="vztprop">' + T("Enviar propuesta al pastor", "Send suggestion to the pastor") + '</button><button class="vz-btn line" data-a="vztmode" data-v="">' + T("Cancelar", "Cancel") + "</button>";
    } else if (v.status === "requested" && v.wait === "team") {
      var opts = [v.d1, v.d2].map(function (w, i) { return w ? '<button class="vz-opt' + (S.pick === i ? " on" : "") + '" data-a="vzpick" data-n="' + i + '"><span class="ck">' + (S.pick === i ? "✓" : "") + "</span><span><small>" + (i ? T("Alternativa", "2nd choice") : T("Principal", "1st choice")) + "</small>" + esc(whenText(w)) + "</span></button>" : ""; }).join("");
      h += '<p class="vz-lb">' + T("Fechas del pastor", "Pastor's dates") + '</p><div class="vz-opts">' + opts + '</div><p class="vz-lb">' + T("¿Quién va?", "Who's going?") + "</p>" + chips() +
        '<p class="vz-lb">' + T("Mensaje al pastor (opcional)", "Message to the pastor (optional)") + '</p><textarea class="cc-ta" id="vzb" rows="2">' + esc(S.body) + "</textarea>" +
        vMsg() + '<button class="vz-btn navy" data-a="vztok">' + T("Confirmar visita", "Confirm visit") + '</button><button class="vz-btn line" data-a="vztmode" data-v="propose">' + T("No podemos esas fechas", "We can't make those dates") + "</button>";
    } else if (v.status === "requested") {
      h += '<div class="cc-wait"><span class="dots"><i></i><i></i><i></i></span>' + T("Esperando la respuesta del pastor a estas fechas:", "Waiting for the pastor to answer these dates:") + "</div><ul class=\"vz-ul\">" + (v.proposed || []).map(function (w) { return "<li>" + esc(whenText(w)) + "</li>"; }).join("") + "</ul>" + vKV(T("Van", "Who"), esc(who)) +
        '<button class="vz-btn line" data-a="vztmode" data-v="propose">' + T("Cambiar la propuesta", "Change the suggestion") + "</button>";
    } else if (v.status === "confirmed") {
      h += vKV(T("Fecha", "Date"), "<b>" + esc(whenText(v.when)) + "</b>") + vKV(T("Van", "Who"), esc(who)) +
        '<p class="vz-lb">' + T("¿Cómo les fue? (queda en la bitácora)", "How did it go? (saved to the care log)") + '</p><textarea class="cc-ta" id="vzsum" rows="2" placeholder="' + T("Ej. Predicó Alan; unas 80 personas; oramos por la familia pastoral.", "E.g. Alan preached; about 80 people; we prayed for the pastor's family.") + '">' + esc(S.sum) + "</textarea>" +
        vMsg() + '<button class="vz-btn navy" data-a="vztdone">' + T("Marcar como realizada", "Mark as done") + '</button><button class="vz-btn line" data-a="vztmode" data-v="propose">' + T("Proponer otra fecha", "Suggest another date") + '</button><button class="vz-lk danger" data-a="vztcancel">' + T("Cancelar la visita", "Cancel the visit") + "</button>";
    } else if (v.status === "done") {
      h += vKV(T("Fecha", "Date"), esc(whenText(v.when))) + vKV(T("Fueron", "Went"), esc(who)) + '<p class="vz-note">' + T("Quedó anotada en el registro de acompañamiento.", "It's saved in the care log.") + "</p>";
    } else h += '<p class="vz-note">' + T("Visita cancelada.", "Visit cancelled.") + "</p>";
    return h + "</div>";
  }

  /* Equipo: pedir la visita desde la ficha del pastor */
  function visitNewKid() { var m = location.pathname.match(/^\/app\/team\/visita\/([0-9a-f-]{36})/); return m ? m[1] : ""; }
  async function loadVPrep(kid) {
    if (A.vzBusy) return; A.vzBusy = 1;
    try { var r = await sb().rpc("staff_visit_prep", { p_kid: kid }); if (r.error) throw r.error; var d = r.data || {};
      A.vzN = { kid: kid, prep: d, church: d.church || {}, svc: d.svc || [], editC: false, editS: false, team: A.me && A.me.email ? [String(A.me.email).toLowerCase()] : [], d1: null, body: "" };
    } catch (e) { A.vzN = { kid: kid, err: 1 }; }
    A.vzBusy = 0; paint();
  }
  function visitNewHTML() {
    var kid = visitNewKid(), S = A.vzN;
    var h = '<div class="kn-top"><a href="/staff/member/' + kid + '" class="bk">' + svg("back") + T("Ficha del pastor", "Pastor's record") + "</a></div>";
    if (!S || S.kid !== kid) { loadVPrep(kid); return h + '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    if (S.err) return h + emptyHTML("bell", T("No se pudo abrir", "Couldn't open"), T("Puede que este miembro no exista o que su rol no permita pedir visitas.", "This member may not exist, or your role can't request visits."));
    A.vzCur = S; var p = S.prep;
    h += '<div class="kc-h"><span class="ic vz-ic">' + cci("visit") + "</span><div><h1>" + T("Solicitar visita", "Request a visit") + "</h1><p>" + esc(p.name || "") + T(" · al pastor le llega un aviso para confirmar.", " · the pastor gets a notice to confirm.") + "</p></div></div>";
    if (p.open) return h + '<div class="vz-hi soft"><h3>' + T("Ya hay una visita en curso", "There's already a visit in progress") + '</h3><a class="vz-btn navy" href="/app/team/cc/' + p.open + '">' + T("Abrir la visita", "Open the visit") + "</a></div>";
    if (!p.member) h += '<p class="vz-note">' + T("Este contacto no tiene ficha de miembro activa.", "This contact has no active member record.") + "</p>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Fecha y hora", "Date and time") + "</p>" + whenEdit("vzw1", S.d1, S.svc) + (S.svc.length ? '<p class="vz-note">' + T("Sus horarios: ", "Their services: ") + esc(svcText(S.svc)) + "</p>" : "") + "</div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("¿Quién va?", "Who's going?") + '</p><div class="kc-chips vz-team">' + (p.team || []).map(function (t) { return '<button data-a="vztm" data-v="' + esc(t.email) + '" class="' + (S.team.indexOf(t.email) >= 0 ? "on" : "") + '">' + esc(t.name) + "</button>"; }).join("") + "</div></div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Iglesia", "Church") + (S.editC ? "" : ' <button class="vz-lk" data-a="vzeditc">' + T("Editar", "Edit") + "</button>") + "</p>" + (S.editC ? churchEdit(S.church) : churchView(S.church)) + "</div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Horarios de servicio", "Service times") + (S.editS ? "" : ' <button class="vz-lk" data-a="vzedits">' + T("Editar", "Edit") + "</button>") + "</p>" + (S.editS ? svcEdit(S.svc) : svcView(S.svc)) + "</div>";
    h += '<div class="vz-card"><p class="vz-lb">' + T("Mensaje al pastor (opcional)", "Message to the pastor (optional)") + '</p><textarea class="cc-ta" id="vzb" rows="3">' + esc(S.body || "") + "</textarea></div>";
    h += vMsg() + '<button class="vz-btn navy big" data-a="vznew">' + T("Enviar al pastor", "Send to the pastor") + "</button>";
    return '<div class="kc">' + h + "</div>";
  }

  /* Página pública del correo: kaie44.org/visita/<código> */
  async function loadVPublic() {
    var P = A.vzP; if (!P || P.busy) return; P.busy = 1;
    try { var r = await sb().rpc("cc_visit_public", { p_token: P.token }); if (r.error) throw r.error; P.data = r.data; P.err = 0; } catch (e) { P.data = null; P.err = 1; }
    P.busy = 0; paintVPublic();
  }
  function paintVPublic() {
    var root = $("kvis"); if (!root) return; var P = A.vzP;
    var h = '<div class="vzp">';
    if (!P.data && !P.err) h += '<div class="ka-load"><div class="ka-sp"></div></div>';
    else if (P.err) h += '<div class="vz-hi soft"><h3>' + T("Enlace no válido", "Invalid link") + "</h3><p>" + T("Este enlace venció o no es correcto. Abra la app de KAI o escriba a info@kaie44.org.", "This link has expired or isn't valid. Open the KAI app or write to info@kaie44.org.") + "</p></div>";
    else {
      var d = P.data, v = Object.assign({ _id: d.id, team_names: d.team_names }, d.visit || {});
      h += ccBand("visit", T("Visita a su iglesia", "Visit to your church"), (d.name ? esc(d.name) + " · " : "") + (d.who ? T("Le atiende ", "With ") + "<b>" + esc(d.who) + "</b>" : ""), "/app/help", vSteps(v)).replace(/<a class="ka-evback"[^>]*>.*?<\/a>/, "");
      if (d.last && v.status === "requested" && v.wait === "pastor") h += '<div class="vz-last"><small>' + T("Mensaje del equipo", "Message from the team") + "</small><p>" + esc(d.last).replace(/\n/g, "<br>") + "</p></div>";
      h += '<div class="vz-wrap">' + visitCard(v, true) + "</div>";
      h += '<p class="cc-help">' + T("¿Prefiere la app? ", "Prefer the app? ") + '<a href="/instalar">' + T("Instálela aquí", "Install it here") + "</a> · " + T("Ayuda: ", "Help: ") + '<a href="tel:+19092759909">(909) 275-9909</a></p>';
    }
    root.innerHTML = h + "</div>";
  }
  document.addEventListener("click", function (e) {
    var root = $("kvis"); if (!root || !root.contains(e.target)) return;
    var a = e.target.closest("[data-a]"); if (!a || !/^vz/.test(a.dataset.a)) return;
    e.preventDefault(); vzClick(a.dataset.a, a, true);
  });

  async function vzClick(k, a, pub) {
    var S = A.vzCur; vzSync(S); var svcOk = function (x) { return (x || []).filter(function (r) { return r && r.t; }); };
    var rp = function () { if (pub) paintVPublic(); else paint(); };
    var h0 = a.innerHTML; function busy(on, t) { a.disabled = on; if (on && t) a.textContent = t; if (!on) a.innerHTML = h0; }
    try {
      if (k === "vzeditc") { S.editC = true; return rp(); }
      if (k === "vzedits") { S.editS = true; return rp(); }
      if (k === "vzsadd") { S.svc = (S.svc || []).concat([{ d: "sun", t: "" }]); return rp(); }
      if (k === "vzsdel") { var all = []; for (var i = 0; $("vzs-d" + i); i++) all.push({ d: $("vzs-d" + i).value, t: $("vzs-t" + i).value }); all.splice(+a.dataset.n, 1); S.svc = all; return rp(); }
      if (k === "vzpick") { S.pick = +a.dataset.n; return rp(); }
      if (k === "vzmode") { S.mode = a.dataset.v || null; return rp(); }
      if (k === "vztmode") { S.mode = a.dataset.v || null; return rp(); }
      if (k === "vztm") { var e2 = a.dataset.v, ix = S.team.indexOf(e2); if (ix >= 0) S.team.splice(ix, 1); else S.team.push(e2); return rp(); }
      if (k === "vzsend") {
        if (!S.church || !S.church.street || !S.church.city) return vBad(T("Escriba la dirección y la ciudad de su iglesia.", "Enter your church's street address and city."));
        S.svc = svcOk(S.svc); if (!S.svc.length) return vBad(T("Agregue al menos un horario de servicio.", "Add at least one service time."));
        if (!S.d1 || !S.d1.date || !S.d1.time) return vBad(T("Escoja la fecha y la hora principal.", "Choose your first-choice date and time."));
        busy(true, T("Enviando…", "Sending…"));
        var r = await sb().rpc("cc_visit_new", { p_church: S.church, p_svc: S.svc, p_d1: S.d1, p_d2: S.d2 && S.d2.date ? S.d2 : null, p_body: (S.body || "").trim() || null });
        if (r.error) throw r.error; kick(); A.vz = null; A.ccOne = null; loadCC(); KGO("/app/help/" + r.data, true); ccSuccess("visit", r.data); return;
      }
      if (k === "vzok") { busy(true, T("Confirmando…", "Confirming…")); await vReply("confirm"); return; }
      if (k === "vzfix") {
        if (!S.church.street || !S.church.city) return vBad(T("Escriba la dirección y la ciudad.", "Enter the street address and city."));
        busy(true, T("Guardando…", "Saving…")); await vReply("update", { p_church: S.church, p_svc: svcOk(S.svc) }); return;
      }
      if (k === "vzprop") {
        var ds = (S.dates || []).filter(function (w) { return w && w.date; });
        if (!ds.length || !ds[0].time) return vBad(T("Escoja al menos una fecha con hora.", "Choose at least one date with a time."));
        busy(true, T("Enviando…", "Sending…")); await vReply("propose", { p_dates: ds }); return;
      }
      if (k === "vztok" || k === "vztprop" || k === "vztcancel") {
        if (k === "vztok" && !S.team.length) return vBad(T("Escoja quién va.", "Choose who is going."));
        var dts = (S.dates || []).filter(function (w) { return w && w.date; });
        if (k === "vztprop" && !dts.length) return vBad(T("Escoja al menos una fecha.", "Choose at least one date."));
        if (k === "vztcancel" && !confirm(T("¿Cancelar esta visita? Al pastor le llega un aviso.", "Cancel this visit? The pastor will be notified."))) return;
        busy(true, "…");
        var r2 = await sb().rpc("staff_cc_visit_answer", { p_id: S.id, p_action: k === "vztok" ? "confirm" : k === "vztprop" ? "propose" : "cancel", p_pick: S.pick || 0, p_team: S.team, p_dates: dts.length ? dts : null, p_body: (S.body || "").trim() || null });
        if (r2.error) throw r2.error; kick(); A.vzTm = null; A.ccT1 = null; A.ccTeam = null; paint(); return;
      }
      if (k === "vztdone") {
        busy(true, "…"); var r3 = await sb().rpc("staff_cc_visit_done", { p_id: S.id, p_summary: (S.sum || "").trim() || null });
        if (r3.error) throw r3.error; A.vzTm = null; A.ccT1 = null; A.ccTeam = null; paint(); return;
      }
      if (k === "vznew") {
        if (!S.d1 || !S.d1.date || !S.d1.time) return vBad(T("Escoja la fecha y la hora.", "Choose the date and time."));
        if (!S.team.length) return vBad(T("Escoja quién va.", "Choose who is going."));
        busy(true, T("Enviando…", "Sending…"));
        var r4 = await sb().rpc("staff_cc_visit_new", { p_kid: S.kid, p_when: S.d1, p_team: S.team, p_church: S.editC ? S.church : null, p_svc: S.editS ? svcOk(S.svc) : null, p_body: (S.body || "").trim() || null });
        if (r4.error) throw r4.error; kick(); A.vzN = null; A.ccT1 = null; KGO("/app/team/cc/" + r4.data, true); return;
      }
    } catch (err) { busy(false); vBad(vErr(err)); }
  }


  /* Equipo → Concierge */
  async function loadCCTeam() {
    if (A.ccTBusy) return; A.ccTBusy = 1;
    var f = A.ccFilter || "open";
    try { var r = await sb().rpc("staff_cc_list", { p_filter: f }); if (r.error) throw r.error; A.ccTeam = r.data; } catch (e) { A.ccTeam = { rows: [], err: true }; }
    A.ccTeamF = f;
    A.ccTBusy = 0; paint();
  }
  async function loadCCTeamOne(id) {
    if (A.ccBusy === "t" + id) return; A.ccBusy = "t" + id;
    try { var r = await sb().rpc("staff_cc_get", { p_id: id }); if (r.error) throw r.error; A.ccT1 = r.data; } catch (e) { A.ccT1 = { id: id, err: true }; }
    A.ccBusy = null; paint(); refreshCCCount();
  }
  async function refreshCCCount() { try { var r = await sb().rpc("staff_cc_count"); if (!r.error) { A.ccCount = r.data || 0; A.tcount = teamCount(); var nv = $("ka-navw"); if (nv && nv.innerHTML) nv.innerHTML = navHTML(A.tab); } } catch (e) {} }
  function ccTeamHTML() {
    var id = teamCCId();
    var h = '<div class="kn-top"><a href="' + (id ? "/app/team/cc" : "/app/team") + '" class="bk">' + svg("back") + (id ? "Concierge" : T("Equipo", "Team")) + "</a></div>";
    if (id) return h + ccTeamOneHTML(id);
    h += '<div class="kc-h"><span class="ic nv">' + cci("chat") + "</span><div><h1>Concierge</h1><p>" + T("Peticiones de los pastores. Usted ve solo los tipos que le tocan.", "Requests from pastors. You only see the types assigned to your role.") + "</p></div></div>";
    var f = A.ccFilter || "open";
    h += '<div class="ka-seg cc-seg">' + [["open", T("Abiertas", "Open")], ["mine", T("Mías", "Mine")], ["done", T("Resueltas", "Resolved")]].map(function (x) {
      return '<button data-a="ccf" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    var t = A.ccTeam;
    if (!t || A.ccTeamF !== f) { loadCCTeam(); return h + '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    var rows = t.rows || [];
    if (!rows.length) return h + emptyHTML("bell", f === "done" ? T("Aún no hay resueltas", "None resolved yet") : T("Todo al día", "All caught up"), f === "mine" ? T("No tiene peticiones asignadas.", "You have no assigned requests.") : T("Cuando un pastor pida ayuda, aparecerá aquí y le llegará un aviso.", "When a pastor asks for help, it shows up here and you get a notice."));
    return h + '<div class="cc-list">' + rows.map(function (r) {
      return '<a class="cc-r k-' + r.kind + (r.unread ? " new" : "") + '" href="/app/team/cc/' + r.id + '"><span class="gi gi-sm">' + cci(r.kind) + '</span><span class="tx"><b>' + esc(r.name) + '</b><small>' + (r.kind === "care" ? "🔒 " : "") + esc(r.last || "") + "</small><em>" +
        '<i class="cc-st s-' + r.status + '">' + ccStTeam(r.status) + "</i>" + esc(kindName(r.kind)) + " · " + (r.who ? esc(r.who) : T("Sin asignar", "Unassigned")) + " · " + esc(agoT(r.updated_at)) + "</em></span>" + (r.unread ? '<i class="dot"></i>' : "") + "</a>";
    }).join("") + "</div>";
  }
  function ccTeamOneHTML(id) {
    var d = A.ccT1;
    if (!d || d.id !== id) { loadCCTeamOne(id); return '<div class="ka-load"><div class="ka-sp"></div></div>'; }
    if (d.err) return emptyHTML("bell", T("No encontramos esta petición", "We couldn't find this request"), T("Puede que no le corresponda a su rol.", "It may not belong to your role."));
    var tel = String(d.phone || "").replace(/[^\d+]/g, "");
    var h = '<div class="cc-who k-' + d.kind + '"><div class="cc-top">' + avatar({ full_name: d.name, photo_url: d.photo_url }) + "<div><b>" + esc(d.name) + "</b><span>" + esc([d.title, d.church, d.city].filter(Boolean).join(" · ")) + "</span></div></div>" +
      '<div class="cc-kd"><span class="kp2 k-' + d.kind + '">' + cci(d.kind) + esc(kindName(d.kind)) + "</span><span>" + T("Prefiere: ", "Prefers: ") + "<b>" + contactName(d.contact) + "</b></span></div>" +
      '<div class="cc-ct">' + (tel ? '<a href="tel:' + esc(tel) + '">' + cci("phone") + T("Llamar", "Call") + '</a><a href="sms:' + esc(tel) + '">' + cci("msg") + T("Texto", "Text") + "</a>" : "") + '<a href="mailto:' + esc(d.email) + '">' + cci("mail") + T("Correo", "Email") + "</a></div></div>";
    if (d.kind === "visit") h += visitTeamHTML(d);
    else h += '<div class="kc-sec">' + T("Estado", "Status") + '</div><div class="ka-seg">' + ["new", "progress", "done"].map(function (s) {
      return '<button data-a="ccst" data-v="' + s + '" data-id="' + d.id + '" aria-pressed="' + (d.status === s) + '">' + ccStTeam(s) + "</button>"; }).join("") + "</div>";
    h += '<div class="kc-sec">' + T("Le da seguimiento", "Followed up by") + '</div><select class="kc-in" id="cc-as" data-id="' + d.id + '"><option value="">' + T("Sin asignar", "Unassigned") + "</option>" +
      (d.team || []).map(function (p) { return '<option value="' + esc(p.email) + '"' + (String(d.assigned_to || "").toLowerCase() === p.email ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select>";
    h += '<div class="kc-sec">' + T("Conversación", "Conversation") + "</div>" + bubbles(d.msgs, true);
    var mode = A.ccMode || "reply";
    h += '<div class="ka-seg cc-mode"><button data-a="ccmode" data-v="reply" aria-pressed="' + (mode === "reply") + '">' + T("Al pastor", "To pastor") + '</button><button data-a="ccmode" data-v="note" aria-pressed="' + (mode === "note") + '">' + T("Nota interna", "Internal note") + "</button></div>";
    h += '<div class="cc-reply' + (mode === "note" ? " int" : "") + '"><textarea class="kc-in" id="cc-r" rows="3" maxlength="2000" placeholder="' + (mode === "note" ? T("Solo la ve el equipo…", "Only the team sees it…") : T("El pastor lo verá en su app…", "The pastor will see it in the app…")) + '"></textarea><button class="ka-btn ' + (mode === "note" ? "gold" : "navy") + '" data-a="cctrep" data-id="' + d.id + '" aria-label="' + T("Enviar", "Send") + '">' + svg("send") + '</button></div><p class="ka-msg" id="cc-m"></p>';
    return h;
  }
  async function ccClick(k, a) {
    var m = $("cc-m");
    function bad(t) { if (m) { m.textContent = t; m.className = "ka-msg err"; } a.disabled = false; }
    if (k === "cctop") { var ft = A.ccForm, bt = $("cc-b"); if (bt) ft.body = bt.value; ft.topics = ft.topics || []; var ix = ft.topics.indexOf(a.dataset.v); if (ix >= 0) ft.topics.splice(ix, 1); else ft.topics.push(a.dataset.v); paint(); return true; }
    if (k === "ccext") { var fe = A.ccForm, be = $("cc-b"); if (fe && be) fe.body = be.value; return false; }
    if (k === "cccon") { var f = A.ccForm; var b = $("cc-b"), ph = $("cc-ph"); if (b) f.body = b.value; if (ph) f.phone = ph.value; f.contact = a.dataset.v; paint(); return true; }
    if (k === "ccnew") {
      var F = A.ccForm, bb = $("cc-b"), pp = $("cc-ph"); F.body = bb ? bb.value.trim() : ""; if (pp) F.phone = pp.value.trim();
      var tops = F.kind === "leader" ? LEADT().filter(function (o) { return (F.topics || []).indexOf(o[0]) >= 0; }).map(function (o) { return o[1]; }) : [];
      if (F.kind === "leader" && !tops.length && F.body.length < 5) return bad(T("Escoja Instituto Morphē, Talleres o ambos.", "Choose Instituto Morphē, Workshops or both.")), true;
      if (F.kind !== "leader" && F.body.length < 5) return bad(T("Cuéntenos un poco más en el mensaje.", "Tell us a little more in the message.")), true;
      var sendBody = tops.length ? T("Me interesa: ", "I'm interested in: ") + tops.join(" · ") + (F.body ? "\n\n" + F.body : "") : F.body;
      a.disabled = true; a.textContent = T("Enviando…", "Sending…");
      try {
        var r = await sb().rpc("cc_new", { p_kind: F.kind, p_body: sendBody, p_contact: F.contact, p_phone: (F.contact === "phone" || F.contact === "text") ? F.phone : null });
        if (r.error) throw r.error; kick(); var kk = F.kind; A.ccForm = null; A.ccOne = null; loadCC(); KGO("/app/help/" + r.data, true); ccSuccess(kk, r.data);
      } catch (e) { a.textContent = T("Enviar al equipo", "Send to the team"); bad(ccErr(e)); }
      return true;
    }
    if (k === "ccrep" || k === "cctrep") {
      var ta = $("cc-r"), txt = ta ? ta.value.trim() : ""; if (!txt) { if (ta) ta.focus(); return true; }
      a.disabled = true;
      try {
        var id = +a.dataset.id, rr = k === "ccrep" ? await sb().rpc("cc_reply", { p_id: id, p_body: txt }) : await sb().rpc("staff_cc_reply", { p_id: id, p_body: txt, p_internal: (A.ccMode || "reply") === "note" });
        if (rr.error) throw rr.error; if ((A.ccMode || "reply") !== "note" || k === "ccrep") kick();
        if (k === "ccrep") { A.ccOne = null; loadCC(); } else { A.ccT1 = null; A.ccTeam = null; }
        paint();
      } catch (e) { bad(ccErr(e)); }
      return true;
    }
    if (k === "ccf") { A.ccFilter = a.dataset.v; A.ccTeam = null; paint(); return true; }
    if (k === "ccmode") { var t2 = $("cc-r"), keep = t2 ? t2.value : ""; A.ccMode = a.dataset.v; paint(); var t3 = $("cc-r"); if (t3) { t3.value = keep; t3.focus(); } return true; }
    if (k === "ccst") {
      a.disabled = true;
      try { var rs = await sb().rpc("staff_cc_set", { p_id: +a.dataset.id, p_status: a.dataset.v }); if (rs.error) throw rs.error; if (a.dataset.v === "done") kick(); A.ccT1 = null; A.ccTeam = null; paint(); }
      catch (e) { bad(T("No se pudo cambiar el estado.", "Couldn't change the status.")); }
      return true;
    }
    return false;
  }
  document.addEventListener("change", async function (e) {
    var s = e.target; if (!s || s.id !== "cc-as") return;
    s.disabled = true;
    try { var r = await sb().rpc("staff_cc_set", { p_id: +s.dataset.id, p_assign: s.value }); if (r.error) throw r.error; kick(); A.ccT1 = null; A.ccTeam = null; paint(); }
    catch (x) { s.disabled = false; var m = $("cc-m"); if (m) { m.textContent = T("No se pudo asignar.", "Couldn't assign."); m.className = "ka-msg err"; } }
  });

  /* ---------- Página kaie44.org/instalar ---------- */
  function instPlat() { return A.instP || (isAndroid() ? "android" : "ios"); }
  function instIOSBrowserOk() { var u = navigator.userAgent; return !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\//.test(u); }
  var KI = {
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
    plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
    dots: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
    tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0 0V8.5a1.5 1.5 0 0 1 3 0V11m0 0v-1a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 15a1.5 1.5 0 0 1 2.4-1.8L9 16"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v7h-4M17 21v-1"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    svc: '<path d="M3.5 17.5h17M5 17.5a7 7 0 0 1 14 0"/><path d="M12 10.5V8.5M10 8.5h4M2.5 20.5h19"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  function ki(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + KI[k] + "</svg>"; }
  function instStep(n, ic, t, d, demo) {
    return '<li><span class="ki-n">' + n + '</span><div class="ki-tx"><b>' + t + "</b>" + (d ? "<small>" + d + "</small>" : "") + (demo || "") + '</div><span class="ki-ic">' + ki(ic) + "</span></li>";
  }
  function instHTML() {
    var p = instPlat(), base = /(^|\.)kaie44\.org$/.test(location.hostname) ? "https://www.kaie44.org" : location.origin;
    var h = '<div class="ki"><div class="ki-hero"><i class="ki-g1"></i><i class="ki-g2"></i><img class="ki-icon" src="apple-touch-icon.png" alt="KAI"><small>Kingdom Alliance International</small><h1>' + T("La app de KAI", "The KAI app") + "</h1><p>" +
      T("Su credencial, los eventos, los avisos del equipo y el Concierge, siempre en su teléfono. Sin tiendas de apps: se instala desde aquí en un minuto.", "Your credential, events, team notices and Concierge, always on your phone. No app store: install it from here in a minute.") + "</p></div>";
    if (standalone()) return h + '<div class="ki-card ki-done"><span class="ki-ok">✓</span><h2>' + T("Ya tiene la app instalada", "You already have the app") + '</h2><a class="ki-btn" href="/app">' + T("Abrir la app", "Open the app") + "</a></div></div>";
    h += '<div class="ki-ben">' + [["qr", T("Credencial con QR", "Credential with QR"), T("Para mostrarla donde la pidan", "Show it wherever it's asked for")],
      ["cal", T("Eventos", "Events"), T("Regístrese y agréguelos a su calendario", "Register and add them to your calendar")],
      ["bell", T("Avisos al instante", "Instant notices"), T("Del equipo y recordatorios de reuniones", "From the team, plus meeting reminders")],
      ["svc", "Concierge", T("Pida mentor, orientación u oración", "Ask for mentoring, guidance or prayer")]].map(function (b) {
      return '<div><span class="ki-bic">' + ki(b[0]) + "</span><b>" + b[1] + "</b><small>" + b[2] + "</small></div>"; }).join("") + "</div>";
    h += '<div class="ki-card"><h2>' + T("Cómo instalarla", "How to install it") + '</h2><div class="ki-seg" role="tablist">' + [["ios", "iPhone"], ["android", "Android"]].map(function (x) {
      return '<button data-ki="' + x[0] + '" role="tab" aria-selected="' + (p === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    if (p === "ios") {
      if (isIOS() && !instIOSBrowserOk()) h += '<div class="ki-warn"><b>' + T("Ábrala en Safari", "Open it in Safari") + "</b>" + T("En iPhone, la app solo se instala desde Safari. Copie el enlace y péguelo en Safari.", "On iPhone the app only installs from Safari. Copy the link and paste it into Safari.") +
        '<button class="ki-btn ki-sm" data-ki-copy="' + base + '/instalar">' + ki("link") + T("Copiar enlace", "Copy link") + "</button></div>";
      h += '<ol class="ki-steps">' +
        instStep(1, "share", T("Toque el botón Compartir", "Tap the Share button"), T("Es el cuadrito con flecha hacia arriba, abajo en Safari (o arriba, en iPad).", "It's the square with an up arrow at the bottom of Safari (top on iPad)."),
          '<span class="ki-demo">' + ki("share") + "</span>") +
        instStep(2, "plus", T("Toque \"Agregar a pantalla de inicio\"", "Tap \"Add to Home Screen\""), T("Si no lo ve, deslice la lista hacia arriba.", "If you don't see it, scroll the list up."),
          '<span class="ki-demo ki-row">' + ki("plus") + T("Agregar a pantalla de inicio", "Add to Home Screen") + "</span>") +
        instStep(3, "tap", T("Toque \"Agregar\"", "Tap \"Add\""), T("Arriba a la derecha. El ícono de KAI aparece en su pantalla.", "Top right. The KAI icon appears on your screen.")) +
        instStep(4, "key", T("Abra KAI desde el ícono y entre", "Open KAI from the icon and sign in"), T("Con su correo y el código de 6 números que le llega.", "With your email and the 6-digit code we send you.")) +
        instStep(5, "bell", T("Active los avisos", "Turn on notices"), T("En Avisos toque \"Activar avisos\" y luego \"Permitir\".", "In Notices tap \"Turn on notices\", then \"Allow\".")) + "</ol>";
    } else if (p === "android") {
      if (A.deferred) h += '<button class="ki-btn wide" data-ki-install="1">' + T("Instalar la app de KAI", "Install the KAI app") + "</button><p class=\"ki-or\">" + T("o siga estos pasos", "or follow these steps") + "</p>";
      h += '<ol class="ki-steps">' +
        instStep(1, "dots", T("En Chrome, toque el menú ⋮", "In Chrome, tap the ⋮ menu"), T("Arriba a la derecha.", "Top right.")) +
        instStep(2, "plus", T("Toque \"Instalar app\"", "Tap \"Install app\""), T("En algunos teléfonos dice \"Agregar a la pantalla principal\".", "On some phones it says \"Add to Home screen\".")) +
        instStep(3, "key", T("Abra KAI y entre", "Open KAI and sign in"), T("Con su correo y el código de 6 números que le llega.", "With your email and the 6-digit code we send you.")) +
        instStep(4, "bell", T("Active los avisos", "Turn on notices"), T("En Avisos toque \"Activar avisos\" y luego \"Permitir\".", "In Notices tap \"Turn on notices\", then \"Allow\".")) + "</ol>";
    }
    h += "</div>";
    h += '<div class="ki-help"><b>' + T("¿Necesita ayuda?", "Need help?") + "</b> " + T("Llame a Ismael ", "Call Ismael ") + '<a href="tel:+19092759909">(909) 275-9909</a> · <a href="/membership">' + T("¿Olvidó su contraseña?", "Forgot your password?") + "</a></div>";
    return h + "</div>";
  }
  function instBanner(v) {
    var old = $("ki-ban"); if (old && v !== "membership") old.remove();
    if (v !== "membership" || standalone() || !(isIOS() || isAndroid())) return;
    try { if (localStorage.getItem("kai-inst-ban-x")) return; } catch (e) {}
    var host = document.querySelector('.view[data-v="membership"]'); if (!host || $("ki-ban")) return;
    var d = document.createElement("a"); d.id = "ki-ban"; d.className = "ki-ban"; d.href = "/instalar";
    d.innerHTML = '<img src="apple-touch-icon.png" alt=""><span><b>' + T("Lleve su credencial en su teléfono", "Carry your credential on your phone") + "</b><small>" + T("Instale la app de KAI · 1 minuto", "Install the KAI app · 1 minute") + '</small></span><em>' + T("Instalar", "Install") + '</em><button type="button" aria-label="' + T("Cerrar", "Close") + '">×</button>';
    d.querySelector("button").addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); try { localStorage.setItem("kai-inst-ban-x", "1"); } catch (x) {} d.remove(); });
    host.insertBefore(d, host.firstChild);
  }
  function paintInst() { var r = $("kinst"); if (r) r.innerHTML = instHTML(); }
  document.addEventListener("click", async function (e) {
    var b = e.target.closest && e.target.closest("[data-ki],[data-ki-copy],[data-ki-install]"); if (!b || !$("kinst") || !$("kinst").contains(b)) return;
    if (b.dataset.ki) { A.instP = b.dataset.ki; paintInst(); return; }
    if (b.dataset.kiCopy) { try { await navigator.clipboard.writeText(b.dataset.kiCopy); b.lastChild.textContent = T("¡Copiado!", "Copied!"); } catch (x) { prompt(T("Copie este enlace:", "Copy this link:"), b.dataset.kiCopy); } return; }
    if (b.dataset.kiInstall && A.deferred) { A.deferred.prompt(); try { await A.deferred.userChoice; } catch (x) {} A.deferred = null; paintInst(); }
  });

  document.addEventListener("input", function (e) { if (e.target && /^vz/.test(e.target.id || "") && A.vzCur) vzSync(A.vzCur); });
  document.addEventListener("change", function (e) { if (e.target && /^vz/.test(e.target.id || "") && A.vzCur) vzSync(A.vzCur); });

  /* ---------- Recursos para miembros (/app/recursos) ----------
     Lee recursos/catalogo.json (lo mantiene el chat Recursos). La pestaña la ven todos; descargar solo
     quien tiene su cuota pagada (res_access). Archivos de /recursos/… se piden a la carpeta privada
     «recursos» de Supabase Storage con un enlace de 10 minutos; los demás (p. ej. /anuario/…) se abren directo.
     Mismas reglas que resources.js del sitio. Prefijo CSS: rs- */
  var RSI = {
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1.5 6.5L12 18l4.5 2-1.5-6.5"/>',
    pulpit: '<path d="M6 9h12l-1.5 11h-9z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    play: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    shield: '<path d="M12 3.5 19 6v5.5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
    doc: '<path d="M7 3.5h7l4 4V20H7z"/><path d="M14 3.5V8h4"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    dl: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5"/><path d="M5 19h14"/>',
    ext: '<path d="M14 5h5v5M19 5l-8 8"/><path d="M17 14v5H5V7h5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>'
  };
  function rsi(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (RSI[k] || RSI.doc) + "</svg>"; }
  function rsToday() { try { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function rsLive(it) { return !it.date || it.date <= rsToday(); }
  function rsNew(it) { return it.new_until && it.new_until >= rsToday(); }
  function rsNm(o) { return o ? T(o.es || o.en, o.en || o.es) : ""; }
  function rsTx(o, k) { return o ? T(o[k + "_es"] || o[k + "_en"] || "", o[k + "_en"] || o[k + "_es"] || "") : ""; }
  function rsCover(it) { var c = it.cover || {}; return T(c.es || c.en, c.en || c.es); }
  function rsCatId() { var m = location.pathname.match(/^\/app\/recursos\/([a-z0-9_-]+)/i); return m ? m[1] : ""; }
  function rsItems(cat) { return ((A.rs && A.rs.cat && A.rs.cat.items) || []).filter(function (it) { return rsLive(it) && (!cat || it.cat === cat); }).sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); }); }

  function rsLoad(force) {
    if (A.rs && (A.rs.st === "load" || (A.rs.st === "ok" && !force))) return;
    var cached = null; try { cached = JSON.parse(localStorage.getItem("kai-rs-cat") || "null"); } catch (e) {}
    A.rs = { st: cached ? "ok" : "load", cat: cached, acc: A.rs && A.rs.acc };
    var pc = fetch("/recursos/catalogo.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { A.rs.cat = d; A.rs.st = "ok"; try { localStorage.setItem("kai-rs-cat", JSON.stringify(d)); } catch (e) {} })
      .catch(function () { if (!A.rs.cat) A.rs.st = "err"; else A.rs.st = "ok"; });
    var c = sb();
    var pa = c ? c.rpc("res_access").then(function (x) { if (x.error) throw x.error; var d = x.data || {}; A.rs.acc = { ok: !!d.ok, state: d.state || "none" }; })
      .catch(function () { if (!A.rs.acc) A.rs.acc = { ok: false, state: "err" }; }) : Promise.resolve();
    Promise.all([pc, pa]).then(function () { if (A.tab === "recursos") paint(); });
  }

  function rsGate(acc) {
    var st = acc.state, h = '<div class="rs-gate"><span class="rs-lk">' + rsi("lock") + "</span><h3>" + T("Esta área es solo para miembros", "This area is for members only") + "</h3><p>";
    if (st === "err") return h + T("No pudimos revisar su acceso. Revise su internet e intente de nuevo.", "We couldn't check your access. Check your internet and try again.") + '</p><button class="ka-btn navy" data-a="rsretry">' + T("Intentar de nuevo", "Try again") + "</button></div>";
    h += T("Los miembros de KAI reciben certificados, guiones de ceremonias, el boletín mensual, el Anuario Pastoral y más, gratis para su ministerio.", "KAI members get certificates, ceremony scripts, the monthly newsletter, the Pastoral Planner and more, free for their ministry.") + '</p><div class="rs-acts">';
    if (st === "applied") h += '<a class="ka-btn gold" href="/app/profile">' + T("Pagar mi cuota", "Pay my dues") + '</a><a class="rs-lnk" href="/membership">' + T("Ver mi aplicación", "View my application") + "</a>";
    else if (st === "expired") h += '<a class="ka-btn gold" href="/app/profile">' + T("Renovar mi membresía", "Renew my membership") + "</a>";
    else h += '<a class="ka-btn gold" href="/apply">' + T("Hacerme miembro", "Become a member") + '</a><a class="rs-lnk" href="/join">' + T("Conocer los beneficios", "See the benefits") + "</a>";
    return h + "</div></div>";
  }
  function rsCard(it) {
    var cv = rsCover(it);
    return '<button type="button" class="rs-it" data-a="rsit" data-id="' + esc(it.id) + '"><span class="rs-cv">' + (cv ? '<img src="' + esc(cv) + '" alt="" loading="lazy">' : rsi("doc")) +
      (rsNew(it) ? '<i class="rs-new">' + T("Nuevo", "New") + "</i>" : "") + "</span><b>" + esc(rsNm(it)) + "</b><small>" + esc(rsTx(it, "meta")) + "</small></button>";
  }
  function rsRow(it) {
    var cv = rsCover(it);
    return '<button type="button" class="rs-li" data-a="rsit" data-id="' + esc(it.id) + '"><span class="rs-th">' + (cv ? '<img src="' + esc(cv) + '" alt="" loading="lazy">' : rsi("doc")) + "</span><span class=\"rs-lt\"><b>" + esc(rsNm(it)) +
      (rsNew(it) ? ' <i class="rs-new in">' + T("Nuevo", "New") + "</i>" : "") + "</b><span>" + esc(rsTx(it, "desc")) + "</span><small>" + esc(rsTx(it, "meta")) + "</small></span></button>";
  }
  function rsHTML() {
    var h = hero({ cls: "rs", eb: T("Para miembros", "For members"), title: T("Recursos", "Resources"), sub: T("Material gratis para su ministerio. Descárguelo y úselo en su iglesia.", "Free material for your ministry. Download it and use it in your church.") });
    var R = A.rs;
    if (!R || R.st === "load") return h + '<div class="ka-load"><div class="ka-sp"></div>' + T("Cargando…", "Loading…") + "</div>";
    if (R.st === "err") return h + '<div class="ka-empty"><h3>' + T("No pudimos cargar los recursos", "We couldn't load the resources") + "</h3><p>" + T("Intente de nuevo.", "Please try again.") + '</p><button class="ka-btn navy" data-a="rsretry">' + T("Reintentar", "Try again") + "</button></div>";
    var cats = R.cat.categories || [], id = rsCatId(), acc = R.acc, locked = acc && !acc.ok;
    var c = id && cats.filter(function (x) { return x.id === id; })[0];
    if (c && !locked) {
      var list = rsItems(c.id);
      h += xfHead("/app/recursos", T("Recursos", "Resources")) + '<h2 class="rs-ch"><span class="rs-ic' + (c.gold ? " gold" : "") + '">' + rsi(c.icon) + "</span>" + esc(rsNm(c)) + "</h2>";
      if (!list.length) h += '<p class="rs-empty">' + T("Pronto habrá recursos en esta sección.", "Resources for this section are coming soon.") + "</p>";
      else if (c.by_month) {
        var g = {}; list.forEach(function (it) { var k = (it.date || "").slice(0, 7); (g[k] = g[k] || []).push(it); });
        Object.keys(g).sort().reverse().forEach(function (k) { h += '<h3 class="rs-mo">' + esc(cap(new Date(k + "-15T12:00:00").toLocaleDateString(T("es-MX", "en-US"), { month: "long", year: "numeric" }))) + '</h3><div class="rs-list">' + g[k].map(rsRow).join("") + "</div>"; });
      } else h += '<div class="rs-list">' + list.map(rsRow).join("") + "</div>";
      var nt = rsTx(c, "note"); if (nt) h += '<p class="rs-note">' + esc(nt) + "</p>";
      return h;
    }
    if (locked) h += rsGate(acc);
    var nw = rsItems().filter(rsNew);
    if (nw.length && !locked) h += '<div class="rs-hd"><h2>' + T("Nuevo este mes", "New this month") + "</h2><span>" + esc(cap(new Date().toLocaleDateString(T("es-MX", "en-US"), { month: "long", year: "numeric" }))) + '</span></div><div class="rs-row">' + nw.map(rsCard).join("") + "</div>";
    h += '<div class="rs-hd"><h2>' + T("Categorías", "Categories") + '</h2></div><div class="rs-cats' + (locked ? " locked" : "") + '">' + cats.map(function (k) {
      var n = rsItems(k.id).length, inner = '<span class="rs-ic' + (k.gold ? " gold" : "") + '">' + rsi(k.icon) + '</span><span class="rs-ct"><b>' + esc(rsNm(k)) + "</b><small>" + esc(rsTx(k, "sub")) + "</small></span>" +
        (locked ? "" : n ? '<em class="n">' + n + "</em>" + rsi("chev") : '<em class="rs-soon">' + T("Pronto", "Coming soon") + "</em>");
      return n && !locked ? '<a class="rs-cat" href="/app/recursos/' + esc(k.id) + '">' + inner + "</a>" : '<div class="rs-cat off">' + inner + "</div>";
    }).join("") + "</div>";
    return h;
  }
  function rsSheet(id) {
    var it = ((A.rs && A.rs.cat && A.rs.cat.items) || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var acc = A.rs.acc, cv = rsCover(it), L0 = L_();
    var files = (it.files || []).slice().sort(function (a, b) { return (a.lang === L0 ? 0 : 1) - (b.lang === L0 ? 0 : 1); });
    var old = $("rs-sh"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "rs-sh"; d.className = "ka-sheet rs-sh";
    var body = !acc ? '<p class="rs-wait">' + T("Revisando su acceso…", "Checking your access…") + "</p>" : !acc.ok ? rsGate(acc) :
      files.map(function (f, i) { return '<button type="button" class="rs-dl' + (i ? "" : " main") + '" data-i="' + i + '">' + rsi(f.type === "link" ? "ext" : "dl") + "<span>" + esc(T(f.label_es, f.label_en)) + "</span>" + (f.mb ? "<small>" + esc(f.mb) + " MB</small>" : "") + "</button>"; }).join("") + '<p class="rs-msg" id="rs-msg" role="status"></p>';
    d.innerHTML = '<div class="bg" data-x="1"></div><div class="pn" role="dialog" aria-modal="true" aria-label="' + esc(rsNm(it)) + '"><i class="gr"></i><button class="rs-x" data-x="1" aria-label="' + T("Cerrar", "Close") + '">' + rsi("x") + "</button>" +
      '<div class="rs-top">' + (cv ? '<img src="' + esc(cv) + '" alt="">' : "") + "<div><h3>" + esc(rsNm(it)) + "</h3><p>" + esc(rsTx(it, "desc")) + "</p><small>" + esc(rsTx(it, "meta")) + '</small></div></div><div class="rs-files">' + body + "</div></div>";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) {
      if (e.target.closest("[data-x]")) { d.classList.add("out"); setTimeout(function () { d.remove(); }, 200); return; }
      if (e.target.closest(".rs-gate a")) { d.remove(); return; }
      if (e.target.closest("[data-a=rsretry]")) { d.remove(); A.rs.acc = null; A.rs.st = "ok"; A.rs = null; rsLoad(); return; }
      var b = e.target.closest(".rs-dl"); if (!b) return;
      var f = files[+b.dataset.i], url = (f && f.url) || "", m = url.match(/^\/recursos\/(.+)$/), msg = $("rs-msg");
      if (!m) { window.open(url, "_blank", "noopener"); return; }
      var w = null; try { w = window.open("", "_blank"); } catch (x) {}
      if (msg) { msg.className = "rs-msg"; msg.textContent = T("Preparando su archivo…", "Preparing your file…"); }
      sb().storage.from("recursos").createSignedUrl(decodeURIComponent(m[1]), 600, { download: m[1].split("/").pop() }).then(function (r) {
        if (r.error || !r.data) throw r.error || 0;
        if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl;
        if (msg) msg.textContent = "";
      }).catch(function () { if (w) try { w.close(); } catch (x) {} if (msg) { msg.className = "rs-msg err"; msg.textContent = T("No pudimos preparar el archivo. Intente de nuevo.", "We couldn't prepare the file. Please try again."); } });
    });
  }

  /* ---------- acciones ---------- */
  document.addEventListener("click", async function (e) {
    var root = $("kapp"); if (!root || !root.contains(e.target)) return;
    var a = e.target.closest("[data-a],[data-l]"); if (!a) return;
    if (a.dataset.l) { window.L = a.dataset.l; try { localStorage.setItem("kai-lang", a.dataset.l); } catch (x) {} var lb = document.querySelector('.lang button[data-l="' + a.dataset.l + '"]'); if (lb) lb.click(); else paint(); return; }
    var k = a.dataset.a;
    if (/^cc/.test(k) && await ccClick(k, a)) return;
    if (/^xf/.test(k) && await xfClick(k, a)) return;
    if (/^xi/.test(k) && await xiClick(k, a)) return;
    if (/^vz/.test(k)) { await vzClick(k, a, false); return; }
    if (k === "flip") { A.flip = !A.flip; paint(); return; }
    if (k === "qrfull") { qrFull(); return; }
    if (k === "pushon") { a.disabled = true; pushOn(); return; }
    if (k === "readall") { (A.inbox.rows || []).forEach(function (n) { n.read = true; }); A.unread = 0; A.inbox.unread = 0; paint(); try { await sb().rpc("notice_read", { p_id: null }); } catch (x) {} return; }
    if (k === "rsvp") {
      var id = +a.dataset.id, v = a.dataset.v, n = (A.inbox.rows || []).filter(function (x) { return x.id === id; })[0];
      if (n) { if (n.rsvp !== "yes" && v === "yes") n.yes = (n.yes || 0) + 1; if (n.rsvp === "yes" && v !== "yes") n.yes = Math.max(0, (n.yes || 0) - 1); n.rsvp = v; paint(); }
      try { await sb().rpc("notice_rsvp", { p_id: id, p_ans: v }); } catch (x) {}
      return;
    }
    if (k === "aud") { syncFields(); var ca = C(); if (ca.aud === "event" && ca.event) ca.tplEv = ca.event; ca.aud = a.dataset.v; if (ca.aud === "event" && !ca.event && ca.tpl === 1 && ca.tplEv) ca.event = ca.tplEv; if (ca.tpl === 1 && /^Recordatorio: /.test(ca.title || "")) ca.title = "Recordatorio: " + tplEvTitle(ca);
      if (ca.kind === "meeting" && /^(Reunión del Board( ejecutivo)?|Board meeting|Executive Board meeting)$/.test(ca.title || "")) ca.title = ca.aud === "exec" ? T("Reunión del Board ejecutivo", "Executive Board meeting") : T("Reunión del Board", "Board meeting");
      paint(); return; }
    if (k === "tpl") { var t = TPL[+a.dataset.i], cc = C(); cc.tpl = +a.dataset.i; if (cc.tpl === 1 && A.events && A.events[0] && !cc.tplEv) cc.tplEv = A.events[0].slug; cc.title = t[2] + (cc.tpl === 1 ? tplEvTitle(cc) : ""); cc.body = t[3]; paint(); return; }
    if (k === "when") { syncFields(); C().when = a.dataset.v; paint(); return; }
    if (k === "padd") { syncFields(); var pp = (A.cmpRes || [])[+a.dataset.i]; if (pp) C().people.push(pp); paint(); var qi = $("kc-q"); if (qi) qi.focus(); return; }
    if (k === "pdel") { syncFields(); C().people.splice(+a.dataset.i, 1); paint(); return; }
    if (k === "send") { await sendCompose(a); return; }
    if (k === "cmpx") { A.cmp = null; return; }
    if (k === "ncancel") {
      if (!confirm(T("¿Cancelar este envío? A los invitados de una reunión les llegará el aviso de que se canceló.", "Cancel this? Meeting guests will be told it was cancelled."))) return;
      a.disabled = true; try { await sb().rpc("staff_notice_cancel", { p_id: +a.dataset.id }); try { sb().functions.invoke("kai-push?kick=1", { body: {} }); } catch (x) {} } catch (x) {} loadSent(); return;
    }
    if (k === "tretry") { A.team = { st: "load" }; paint(); loadTeam(); return; }
    if (k === "soon") { sheet(a.dataset.w); return; }
    if (k === "tdone") {
      a.disabled = true;
      try { var r = await sb().rpc("staff_task_done", { p_id: +a.dataset.id }); if (r.error) throw r.error; a.closest(".kt-task").classList.add("done"); setTimeout(loadTeam, 350); } catch (x) { a.disabled = false; }
      return;
    }
    if (k === "retry") { A.st = "load"; paint(); load(); return; }
    if (k === "rsit") { rsSheet(a.dataset.id); return; }
    if (k === "rsretry") { A.rs = null; rsLoad(); paint(); return; }
    if (k === "instx") { store("kai-app-inst-x", 1); paint(); return; }
    if (k === "install" && A.deferred) { A.deferred.prompt(); try { await A.deferred.userChoice; } catch (x) {} A.deferred = null; paint(); return; }
    if (k === "out") {
      a.disabled = true;
      try { await sb().auth.signOut(); } catch (x) {}
      try { localStorage.removeItem("kai-app-m"); } catch (x) {}
      A.m = null; A.roles = []; A.st = "out"; KGO("/app"); return;
    }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('.ka-cred[data-a="flip"]')) { e.preventDefault(); A.flip = !A.flip; paint(); }
  });

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); A.deferred = e; if (A.tab === "home") paint(); if ($("kinst") && $("kinst").offsetParent) paintInst(); });
  window.addEventListener("appinstalled", function () { A.deferred = null; paint(); });


  /* ---------- Credencial en pantalla completa (para escanear) ---------- */
  function qrFull() {
    var m = A.m; if (!m) return;
    var base = /(^|\.)kaie44\.org$/.test(location.hostname) ? "https://www.kaie44.org" : location.origin;
    var url = base + "/verify/" + encodeURIComponent(m.verify_code || ""), qr = "";
    try { var q = window.qrcode(0, "M"); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); } catch (e) { qr = '<p style="color:#5b6577">' + T("Sin conexión para generar el código.", "Offline: can't build the code.") + "</p>"; }
    var st = state(m), d = document.createElement("div"); d.id = "ka-qr"; d.className = "ka-qr";
    d.innerHTML = '<button class="x" data-x="1" aria-label="' + T("Cerrar", "Close") + '">×</button><div class="in"><img src="images/logo.png" alt="KAI">' +
      '<div class="who">' + avatar(m) + "<div><b>" + esc(m.full_name) + "</b><span>" + esc(m.title || "") + "</span></div></div>" +
      '<div class="code">' + qr + '</div><div class="st ' + (st === "active" ? "ok" : "no") + '">' + (st === "active" ? "✓ " + T("Credencial vigente", "Valid credential") : T("Credencial no vigente", "Credential not valid")) + "</div>" +
      '<p class="no">' + esc(m.credential_no || "") + "</p><p class=\"hint\">" + T("Suba el brillo de su pantalla para que el código se lea mejor.", "Turn up your screen brightness so the code scans easily.") + "</p></div>";
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { if (e.target.dataset.x || e.target === d) d.remove(); });
  }

  /* ---------- Ventanas encima: mientras hay una abierta, la pantalla de atrás no se mueve ---------- */
  (function () {
    var y = 0, locked = false, SEL = ".ka-sheet,.ka-qr,.cc-ok";
    function sync() {
      var open = !!document.querySelector(SEL);
      if (open === locked) return; locked = open;
      var b = document.body, h = document.documentElement;
      if (open) { y = window.scrollY || 0; h.classList.add("ka-lock"); b.style.position = "fixed"; b.style.top = -y + "px"; b.style.left = "0"; b.style.right = "0"; b.style.width = "100%"; }
      else { h.classList.remove("ka-lock"); b.style.position = ""; b.style.top = ""; b.style.left = ""; b.style.right = ""; b.style.width = ""; window.scrollTo(0, y); }
    }
    window.KAI_SHEET_OPEN = function () { return locked; };
    function start() { sync(); new MutationObserver(sync).observe(document.body, { childList: true }); }
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  })();

  /* ---------- Jalar hacia abajo para actualizar ---------- */
  (function () {
    var y0 = null, dy = 0, ind = null;
    function on() { return !(window.KAI_SHEET_OPEN && KAI_SHEET_OPEN()) && document.body.classList.contains("is-app") && !document.body.classList.contains("is-appteam") && /^(home|inbox|team|events|recursos)$/.test(A.tab) && (A.st === "in" || A.st === "none"); }
    window.addEventListener("touchstart", function (e) { if (!on() || window.scrollY > 0) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    window.addEventListener("touchmove", function (e) {
      if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy <= 0) return;
      if (!ind) { ind = document.createElement("div"); ind.className = "ka-ptr"; ind.innerHTML = '<i class="ka-sp"></i>'; document.body.appendChild(ind); }
      var p = Math.min(dy, 110); ind.style.transform = "translate(-50%," + (p * .6) + "px) rotate(" + (p * 3) + "deg)"; ind.style.opacity = Math.min(1, p / 70);
    }, { passive: true });
    window.addEventListener("touchend", function () {
      if (y0 == null) return; y0 = null;
      if (ind && dy > 75) { ind.classList.add("go"); refresh().then(function () { if (ind) { ind.remove(); ind = null; } }); }
      else if (ind) { ind.remove(); ind = null; }
    });
  })();
  function refresh() {
    var jobs = [loadEvents()];
    if (A.tab === "recursos") { if (A.rs) A.rs.st = "stale"; rsLoad(true); }
    if (A.roles.length) jobs.push(loadTeam());
    jobs.push(load());
    return Promise.all(jobs).catch(function () {});
  }

  /* ---------- Pantalla de bienvenida al abrir la app instalada ---------- */
  (function () {
    if (!standalone() || !/^\/app/.test(location.pathname)) return;
    var sp = document.createElement("div"); sp.className = "ka-splash"; sp.innerHTML = '<img src="images/app-logo-full.png" alt="Kingdom Alliance International"><i></i>';
    (document.body || document.documentElement).appendChild(sp);
    var t0 = Date.now();
    function done() { var w = Math.max(0, 650 - (Date.now() - t0)); setTimeout(function () { sp.classList.add("out"); setTimeout(function () { sp.remove(); }, 450); }, w); }
    var iv = setInterval(function () { if (A.st !== "load") { clearInterval(iv); done(); } }, 80);
    setTimeout(function () { clearInterval(iv); done(); }, 2500);
  })();

  /* ---------- botón "Volver a la app" en páginas del sitio ---------- */
  function backBtn(v) {
    var b = $("ka-back");
    var show = standalone() && v !== "app";
    if (!show) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("a"); b.id = "ka-back"; b.className = "ka-back"; b.href = "/app"; document.body.appendChild(b); }
    b.innerHTML = svg("back") + T("Volver a la app", "Back to the app");
  }

  /* Barra superior de app para las pantallas del equipo */
  function appBar() {
    var b = $("ka-appbar");
    if (!b) { b = document.createElement("div"); b.id = "ka-appbar"; b.className = "ka-appbar"; document.body.insertBefore(b, document.body.firstChild); }
    var p = location.pathname.replace(/\/+$/, ""), deep = /^\/staff\/(app|member|interview|event)\//.test(p);
    b.innerHTML = '<a class="bk" href="' + (deep ? "javascript:history.back()" : "/app/team") + '">' + svg("back") + "<span>" + (deep ? T("Atrás", "Back") : T("Equipo", "Team")) + "</span></a>" +
      '<img src="images/app-logo-h.png" alt="Kingdom Alliance International"><span class="sp"></span>';
  }
  /* ---------- enganche con el router del sitio ---------- */
  window.KAIAPPX = {
    view: function (v) {
      if (v === "home" && standalone() && !A.homeOk) { A.homeOk = true; KGO("/app", true); return; }
      A.homeOk = true;
      if (v === "app") { try { sessionStorage.setItem("kai-in-app", "1"); } catch (e) {} }
      var inApp = standalone(); try { inApp = inApp || sessionStorage.getItem("kai-in-app") === "1"; } catch (e) {}
      var teamMode = v === "staff" && inApp && !/^\/pago\//.test(location.pathname);
      document.body.classList.toggle("is-app", v === "app" || teamMode);
      document.body.classList.toggle("is-appteam", teamMode);
      backBtn(teamMode ? "app" : v);
      if (teamMode && !A.booted) { A.booted = true; load().then(function () { var n2 = $("ka-navw"); if (n2 && document.body.classList.contains("is-appteam")) n2.innerHTML = navHTML("team"); }); }
      if (teamMode) [250, 1200].forEach(function (ms) { setTimeout(function () { var on = document.querySelector(".sx-nav a.on"), nav = on && on.parentElement; if (nav && on) nav.scrollTo({ left: Math.max(0, on.offsetLeft - 14), behavior: "smooth" }); }, ms); });
      if (teamMode) { appBar(); var nt = $("ka-navw"); if (!nt) { nt = document.createElement("div"); nt.id = "ka-navw"; document.body.appendChild(nt); } nt.innerHTML = navHTML("team"); return; }
      var ab = $("ka-appbar"); if (ab) ab.remove();
      instBanner(v);
      if (v === "vis") { var tk = (location.pathname.match(/^\/visita\/([a-z0-9]{20,64})/i) || [])[1] || ""; try { document.title = T("Visita a su iglesia · KAI", "Visit to your church · KAI"); } catch (e) {} if (!A.vzP || A.vzP.token !== tk) { A.vzP = { on: 1, token: tk }; loadVPublic(); } A.vzP.on = 1; paintVPublic(); var nwv = $("ka-navw"); if (nwv) nwv.innerHTML = ""; return; }
      if (A.vzP) A.vzP.on = 0;
      if (v === "inst") { try { document.title = T("Instalar la app · KAI", "Install the app · KAI"); } catch (e) {} paintInst(); var nw0 = $("ka-navw"); if (nw0) nw0.innerHTML = ""; return; }
      if (v !== "app") { var nw = $("ka-navw"); if (nw) nw.innerHTML = ""; return; }
      try { document.title = "KAI"; } catch (e) {}
      if (!A.booted) { A.booted = true; load(); }
      paint();
      if (A.events === null && A.st === "in") loadEvents();
    }
  };

  /* Al abrir la app instalada en la página de inicio del sitio, ir directo a la app */
  if (standalone() && (location.pathname === "/" || location.pathname === "/index.html") && !location.hash) {
    try { history.replaceState(null, "", "/app"); } catch (e) {}
  }

  /* Service worker (app instalable, sin internet y notificaciones) */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); });
    navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.kai === "go" && e.data.url) { loadInbox(); KGO(e.data.url); } if (e.data && e.data.kai === "push") loadInbox(); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && A.booted && A.st === "in") { loadInbox(); if (A.roles.length && A.tab === "team") loadTeam(); } });
  }

  /* Si la sesión cambia en otra parte del sitio, refrescar */
  setTimeout(function () {
    var c = sb(); if (!c) return;
    c.auth.onAuthStateChange(function (ev) {
      if (ev === "SIGNED_OUT") { A.m = null; A.roles = []; A.st = "out"; if (A.tab) paint(); }
      if (ev === "SIGNED_IN" && A.booted && A.st === "out") { A.st = "load"; load(); }
    });
  }, 0);
})();
