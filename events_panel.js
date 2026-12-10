/* KAI · Panel del equipo → Eventos
   #/staff/events                 lista
   #/staff/event/new              crear
   #/staff/event/ID[/tab]         detalle: regs · team · report · eval · edit
   Usa las utilidades del panel (staff.js) que recibe en "K". */
(function () {
  "use strict";
  var TZ = "America/Los_Angeles", SITE = /(^|\.)kaie44\.org$/.test(location.hostname) ? "https://www.kaie44.org" : location.origin;
  var K = null;
  function lang() { try { return window.L === "en" ? "en" : "es"; } catch (e) { return "es"; } }
  function xx(es, en) { return lang() === "es" ? es : en; }
  function ttl(e) { return lang() === "en" ? (e.title_en || e.title || "") : (e.title || e.title_en || ""); }
  /* Textos fijos (al cargar) que cambian con el idioma: se convierten en texto al usarse. */
  var LZP = { toString: function () { return xx(this.es, this.en); }, valueOf: function () { return this.toString(); } };
  ["toUpperCase", "toLowerCase", "slice", "indexOf", "replace", "split", "trim", "charAt"].forEach(function (m) { LZP[m] = function () { var s = this.toString(); return s[m].apply(s, arguments); }; });
  function LZ(es, en) { var o = Object.create(LZP); o.es = es; o.en = en; return o; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(x) { return K.esc(x); }
  function money(n) { n = +n || 0; return "$" + (n % 1 ? n.toFixed(2) : n.toFixed(0)); }
  function la(iso, o) { try { return new Date(iso).toLocaleString(lang() === "en" ? "en-US" : "es-US", Object.assign({ timeZone: TZ }, o)).replace(/^([^\s,]+),/, "$1"); } catch (e) { return ""; } }
  function ldate(iso) { return la(iso, { weekday: "long", day: "numeric", month: "long" }); }
  function ltime(iso) { return la(iso, { hour: "numeric", minute: "2-digit" }).replace(/\s?a\.\s?m\./, " a.m.").replace(/\s?p\.\s?m\./, " p.m."); }
  function parts(iso) { // → {date:"2026-12-06", time:"17:00"} en hora de California
    if (!iso) return { date: "", time: "" };
    var p = {}; new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso)).forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + "-" + p.month + "-" + p.day, time: (p.hour === "24" ? "00" : p.hour) + ":" + p.minute };
  }
  function toIso(date, time) { // fecha y hora de California → ISO
    if (!date || !time) return "";
    var g = new Date(date + "T" + time + ":00Z");
    var off = (new Date(g.toLocaleString("en-US", { timeZone: TZ })) - new Date(g.toLocaleString("en-US", { timeZone: "UTC" }))) / 60000;
    return new Date(g.getTime() - off * 60000).toISOString();
  }
  var STATUS = { draft: ["s", LZ("Borrador", "Draft")], published: ["g", LZ("Publicado", "Published")], closed: ["y", LZ("Registro cerrado", "Registration closed")], cancelled: ["r", LZ("Cancelado", "Cancelled")] };
  function pill(e) { var past = new Date(e.starts_at) < Date.now() - 6 * 3600e3, s = e.status === "cancelled" ? STATUS.cancelled : past && e.status !== "draft" ? ["s", xx("Terminado", "Finished")] : STATUS[e.status] || ["s", e.status]; return '<span class="pe-pill ' + s[0] + '">' + s[1] + "</span>"; }
  function cal(iso) { return '<div class="pe-cal"><b>' + esc(la(iso, { month: "short" }).replace(".", "").toUpperCase()) + "</b><i>" + esc(la(iso, { day: "numeric" })) + "</i></div>"; }
  function initials(n) { return String(n || "").trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase(); }
  var EMSG = { has_regs: LZ("Este evento ya tiene registros; no se puede eliminar. Use “Cancelar evento”.", "This event already has registrations; it can't be deleted. Use “Cancel event”."), is_cancelled: LZ("Este evento ya está cancelado.", "This event is already cancelled."), use_cancel: LZ("Para cancelar un evento use el botón “Cancelar evento”.", "To cancel an event use the “Cancel event” button."), reason_required: LZ("Escriba el motivo de la cancelación.", "Write the reason for the cancellation.") };
  function err(e) { var m = String((e && e.message) || ""); for (var k in EMSG) if (m.indexOf(k) >= 0) return EMSG[k]; return K.errMsg(e); }
  function copy(t, b) { try { navigator.clipboard.writeText(t); if (b) { var o = b.textContent; b.textContent = xx("Copiado ✓", "Copied ✓"); setTimeout(function () { b.textContent = o; }, 1500); } } catch (e) { window.prompt(xx("Copie el enlace:", "Copy the link:"), t); } }

  /* ---------- LISTA ---------- */
  function list(f) {
    f = f || "next";
    K.loading("events", xx("Eventos", "Events"));
    K.rpc("ev_staff_list").then(function (L) {
      var now = Date.now(), live = function (e) { return e.status !== "draft" && e.status !== "cancelled"; },
          up = L.filter(function (e) { return live(e) && new Date(e.starts_at).getTime() > now - 6 * 3600e3; }).reverse(),
          past = L.filter(function (e) { return live(e) && new Date(e.starts_at).getTime() <= now - 6 * 3600e3; }),
          drafts = L.filter(function (e) { return e.status === "draft"; }),
          canc = L.filter(function (e) { return e.status === "cancelled"; });
      var nxt = up[0], reg = up.reduce(function (a, e) { return a + e.people; }, 0), gst = up.reduce(function (a, e) { return a + e.guests; }, 0);
      var pa = past.filter(function (e) { return e.people; }), avg = pa.length ? Math.round(pa.reduce(function (a, e) { return a + 100 * e.arrived / e.people; }, 0) / pa.length) : null;
      var fill = up.filter(function (e) { return e.capacity; }), cap = fill.reduce(function (a, e) { return a + e.capacity; }, 0), fp = fill.length ? Math.round(100 * fill.reduce(function (a, e) { return a + e.people; }, 0) / cap) : null;
      var dN = nxt ? Math.round((new Date(parts(nxt.starts_at).date + "T12:00:00") - new Date(parts(new Date().toISOString()).date + "T12:00:00")) / 864e5) : null;
      var kpi = K.exSec(xx("Indicadores", "Indicators")) + K.exK([
        { l: xx("PRÓXIMO EVENTO", "NEXT EVENT"), v: nxt ? (dN <= 0 ? xx("Hoy", "Today") : dN === 1 ? xx("Mañana", "Tomorrow") : dN + xx(" días", " days")) : "—", c: "g", s: nxt ? esc(ttl(nxt)) : xx("No hay eventos próximos", "No upcoming events") },
        { l: xx("REGISTRADOS", "REGISTERED"), v: reg, c: "n", s: xx("personas en ", "people in ") + up.length + xx(" evento", " event") + (up.length === 1 ? "" : "s") + (fp != null ? " · " + fp + xx("% del cupo", "% of capacity") : "") },
        { l: xx("INVITADOS", "GUESTS"), v: gst, c: "n", s: xx("no son miembros · posibles aplicaciones", "not members · potential applicants") },
        { l: xx("ASISTENCIA PROMEDIO", "AVERAGE ATTENDANCE"), ring: avg, v: xx("de los registrados llegan", "of registrants show up"), s: xx("en ", "across ") + pa.length + xx(" eventos pasados", " past events") }
      ]);
      var show = f === "past" ? past : f === "draft" ? drafts : f === "cancelled" ? canc : up, html = "", seen = {};
      function row(e) {
        var team = (e.team || []).slice(0, 4).map(function (n) { return "<span title=\"" + esc(n) + "\">" + esc(initials(n)) + "</span>"; }).join("") + ((e.team || []).length > 4 ? "<span>+" + (e.team.length - 4) + "</span>" : "");
        var isPast = new Date(e.starts_at).getTime() <= now - 6 * 3600e3, g = isPast || e.status === "cancelled";
        var pct = isPast ? (e.people ? 100 * e.arrived / e.people : 0) : (e.capacity ? Math.min(100, 100 * e.people / e.capacity) : 0);
        var av = isPast ? "<span>" + e.arrived + xx(" de ", " of ") + e.people + xx(" llegaron", " arrived") + (e.people ? " · " + Math.round(pct) + "%" : "") + "</span>"
          : "<span>" + e.people + xx(" registrados", " registered") + (e.capacity ? xx(" de ", " of ") + e.capacity : "") + "</span>";
        return '<a class="fb-r ex-er' + (e.status === "cancelled" ? " g" : "") + '" href="#/staff/event/' + e.id + '"><div class="fb-ev"><div class="fb-cal' + (g ? " g" : "") + '"><small>' + esc(la(e.starts_at, { month: "short" }).replace(".", "").toUpperCase()) + "</small><b>" + esc(la(e.starts_at, { day: "numeric" })) + '</b></div><div style="min-width:0"><div class="fb-nm">' + esc(ttl(e)) + '</div><div class="fb-sub">' + esc(ldate(e.starts_at)) + " · " + esc(ltime(e.starts_at)) + (e.venue ? " · " + esc(e.venue) : "") + "</div></div></div>" +
          '<div class="fb-av">' + av + (isPast || e.capacity ? '<div class="fb-bar"><i style="width:' + pct + '%' + (isPast && pct >= 85 ? ";background:#1E8449" : "") + '"></i></div>' : "") + '</div><div class="fb-n" data-l="' + xx("Invitados", "Guests") + '">' + (e.guests || 0) + '</div><div class="pe-team ex-tm">' + (team || "<em>—</em>") + '</div><div class="fb-st">' + pill(e) + (e.unpaid ? '<small class="ex-red">' + e.unpaid + xx(" pago(s) pendiente(s)", " pending payment(s)") + "</small>" : "") + "</div></a>";
      }
      show.forEach(function (e) {
        if (e.series && !seen[e.series]) {
          var ss = show.filter(function (x) { return x.series === e.series; });
          if (ss.length > 1) { seen[e.series] = 1; html += xx("<div class=\"ex-grp\"><span>Serie · ", "<div class=\"ex-grp\"><span>Series · ") + esc(e.series) + xx("</span><b>Total de la serie: ", "</span><b>Series total: ") + ss.reduce(function (a, x) { return a + x.people; }, 0) + xx(" registrados</b></div>", " registered</b></div>") + ss.map(row).join(""); return; }
        }
        if (!e.series || !seen[e.series]) html += row(e);
      });
      var can = K.has("admin", "president", "membership");
      var hd = '<div class="fb-h ex-er"><b>' + xx("EVENTO", "EVENT") + "</b><b>" + (f === "past" ? xx("ASISTENCIA", "ATTENDANCE") : xx("REGISTRO", "REGISTRATION")) + '</b><b class="c">' + xx("INVITADOS", "GUESTS") + "</b><b>" + xx("EQUIPO", "TEAM") + "</b><b>" + xx("ESTADO", "STATUS") + "</b></div>";
      K.put(K.hero("events", xx("Panel del equipo", "Team panel"), xx("Eventos", "Events"), K.exSub(xx("Cenas, talleres y reuniones de KAI", "KAI dinners, workshops and gatherings"))) + K.body(kpi + K.exSec(xx("Eventos", "Events")) +
        '<div class="ex-bar">' + K.exTabs([["next", xx("Próximos", "Upcoming"), up.length], ["past", xx("Pasados", "Past"), past.length], ["draft", xx("Borradores", "Drafts"), drafts.length], ["cancelled", xx("Cancelados", "Cancelled"), canc.length]].map(function (x) { return { k: x[0], l: x[1], n: x[2], href: "#/staff/events/" + x[0] }; }), f) +
        (can ? xx("<a class=\"iv-btn\" href=\"#/staff/event/new\">+ Nuevo evento</a>", "<a class=\"iv-btn\" href=\"#/staff/event/new\">+ New event</a>") : "") + "</div>" +
        '<div class="fb-tb ex-t">' + hd + (html || '<p class="fb-empty">' + (f === "draft" ? xx("No hay borradores.", "No drafts.") : f === "cancelled" ? xx("No hay eventos cancelados.", "No cancelled events.") : f === "past" ? xx("Todavía no hay eventos pasados.", "No past events yet.") : xx("No hay eventos próximos.", "No upcoming events.") + (can ? xx(" <a href=\"#/staff/event/new\">Crear un evento</a>", " <a href=\"#/staff/event/new\">Create an event</a>") : "")) + "</p>") + "</div>"));
    }).catch(function (e) { K.put(K.hero0(xx("No pudimos cargar los eventos", "We couldn't load the events"), esc(K.errMsg(e)))); });
  }

  /* ---------- DETALLE ---------- */
  var D = null, COPYSRC = null;
  // Duplicar: abre el formulario de evento nuevo con todo lo del evento original (menos la fecha)
  function dupEvent(x) {
    var e = JSON.parse(JSON.stringify(x.event));
    ["id", "slug", "checkin_pin", "created_at", "created_by", "updated_at", "cancel_reason", "cancelled_at", "starts_at", "ends_at", "reg_until"].forEach(function (k) { delete e[k]; });
    e.status = "draft"; e._from = ttl(x.event);
    var st = parts(x.event.starts_at), en = parts(x.event.ends_at); e._time = st.time; e._end = en.time;
    COPYSRC = { copy: true, event: e, staff: x.staff || [], team_options: x.team_options, series_options: x.series_options };
    KGO("/staff/event/new");
  }
  function detail(id, tab) {
    id = String(id || "").split("?")[0]; tab = tab ? String(tab).split("?")[0] : tab; // ?lang=es u otros parámetros no cambian la pestaña
    if (id === "new") { var cs = COPYSRC; COPYSRC = null; return edit(cs); }
    K.loading("events", xx("Evento", "Event"));
    K.rpc("ev_staff_get", { p_id: id }).then(function (x) {
      D = x;
      var ev0 = x.event, ago = Date.now() - new Date(ev0.starts_at).getTime(), fuOn = ev0.status !== "draft" && ev0.status !== "cancelled" && ago >= -12 * 3600e3, fuHot = fuOn && ago >= 3 * 3600e3 && ago <= 14 * 864e5;
      tab = tab || (fuHot ? "follow" : "regs");
      if (tab === "edit") return edit(x);
      var e = x.event, tabs = [["regs", xx("Registrados", "Registered")], ["team", xx("Equipo y check-in", "Team and check-in")], ["report", xx("Reporte", "Report")], ["eval", xx("Evaluación", "Evaluation")]];
      if (fuOn) { tabs.splice(fuHot ? 0 : 1, 0, ["follow", xx("Seguimiento", "Follow-up")]); tabs.splice(4, 0, ["photos", xx("Fotos", "Photos")]); }
      if (x.can_edit) tabs.push(["edit", xx("Editar evento", "Edit event")]);
      var head = K.hero(null, ldate(e.starts_at) + " · " + ltime(e.starts_at), ttl(e), null, tab === "follow" ? ["#/staff/follow", xx("Seguimiento", "Follow-ups")] : ["#/staff/events", xx("Eventos", "Events")]);
      var nav = '<div class="pe-bar"><div class="pe-tabs2">' + tabs.map(function (t) { return '<a href="#/staff/event/' + e.id + "/" + t[0] + '"' + (t[0] === "follow" ? ' class="fu-tab' + (t[0] === tab ? " on" : "") + '"' : t[0] === tab ? ' class="on"' : "") + ">" + KTAB({ regs: "reg", team: "team", report: "rep", eval: "ev", photos: "cam", follow: "call", edit: "edit" }[t[0]]) + t[1] + (t[0] === "follow" ? '<i class="fu-badge" hidden></i>' : "") + "</a>"; }).join("") + "</div>" +
        '<div class="pe-acts">' + pill(e) + (e.status !== "draft" && e.status !== "cancelled" && new Date(e.starts_at).getTime() <= Date.now() - 6 * 3600e3 ? xx(" <button class=\"btn sm navy\" id=\"pe-brief\">Reporte ejecutivo</button>", " <button class=\"btn sm navy\" id=\"pe-brief\">Executive report</button>") : "") + (x.can_edit ? xx(" <button class=\"btn sm ol\" id=\"pe-dup-ev\">⧉ Duplicar</button>", " <button class=\"btn sm ol\" id=\"pe-dup-ev\">⧉ Duplicate</button>") : "") + (x.can_edit ? (x.regs ? (e.status !== "cancelled" ? xx(" <button class=\"btn sm danger\" id=\"pe-cancel-ev\">Cancelar evento</button>", " <button class=\"btn sm danger\" id=\"pe-cancel-ev\">Cancel event</button>") : "") : xx(" <button class=\"btn sm danger\" id=\"pe-del-ev\">Eliminar</button>", " <button class=\"btn sm danger\" id=\"pe-del-ev\">Delete</button>")) : "") + ' <a class="btn sm ol" target="_blank" rel="noopener" href="' + SITE + "/ev/" + esc(e.slug) + (e.status === "published" ? "" : "?preview=1") + '">' + (e.status === "published" ? xx("Ver página ↗", "View page ↗") : xx("Vista previa ↗", "Preview ↗")) + "</a></div></div>";
      K.put(head + K.body(nav + xx("<div id=\"pe-tab\"><p class=\"st-wait\">Cargando…</p></div>", "<div id=\"pe-tab\"><p class=\"st-wait\">Loading…</p></div>")));
      if (e.status === "cancelled") $(".pe-bar").insertAdjacentHTML("afterend", xx("<div class=\"pe-cx\"><b>Evento cancelado</b>", "<div class=\"pe-cx\"><b>Event cancelled</b>") + (e.cancelled_at ? xx(" el ", " on ") + esc(la(e.cancelled_at, { day: "numeric", month: "long" })) : "") + (e.cancel_reason ? " · " + esc(e.cancel_reason) : "") + "</div>");
      if (e.status === "draft" && x.can_edit) draftBox(x);
      var dl = $("#pe-del-ev"); if (dl) dl.onclick = function () { delEvent(x); };
      var dp = $("#pe-dup-ev"); if (dp) dp.onclick = function () { dupEvent(x); };
      var bf = $("#pe-brief"); if (bf) bf.onclick = function () { brief(x); };
      var cx = $("#pe-cancel-ev"); if (cx) cx.onclick = function () { cancelEvent(x); };
      if (fuHot) fuNudge(x, tab);
      (({ regs: regs, team: team, report: report, "eval": evalTab, photos: photosTab, follow: followTab })[tab] || regs)(x);
    }).catch(function (e) { K.put(K.hero0(xx("No pudimos cargar el evento", "We couldn't load the event"), esc(K.errMsg(e)))); });
  }
  // Aviso de seguimiento: número en la pestaña y franja dorada en las otras pestañas mientras haya personas por contactar.
  function fuNudge(x, tab) {
    var e = x.event;
    K.rpc("staff_followup_list", { p_event: e.id }).then(function (L) {
      var n = (L || []).filter(function (i) { return fuStage(i) === "pend"; }).length;
      var b = $(".fu-tab .fu-badge"); if (b) { b.textContent = n; b.hidden = !n; }
      if (!n || tab === "follow" || $(".fu-nudge")) return;
      var dl = new Date(e.starts_at).getTime() + 48 * 3600e3, left = dl - Date.now(), hrs = Math.round(Math.abs(left) / 3600e3);
      var bar = $(".pe-bar"); if (!bar) return;
      bar.insertAdjacentHTML("afterend", '<a class="fu-nudge" href="#/staff/event/' + e.id + '/follow">' + KTAB("call") + "<div><b>" + xx("Seguimiento pendiente: ", "Follow-up pending: ") + n + xx(n === 1 ? " familia por contactar" : " familias por contactar", n === 1 ? " family to contact" : " families to contact") + "</b><span>" +
        (left > 0 ? xx("Meta: llamar a todos en las 48 horas del evento · faltan ", "Goal: call everyone within 48 hours of the event · ") + hrs + xx(" horas", " hours left") : xx("La meta de 48 horas ya pasó · venció hace ", "The 48-hour goal has passed · overdue by ") + hrs + xx(" horas", " hours")) + "</span></div><em>" + xx("Abrir seguimiento →", "Open follow-up →") + "</em></a>");
    }).catch(function () {});
  }
  function tabPut(h) { var t = $("#pe-tab"); if (t) t.innerHTML = h; }

  var PAY = { free: "", pending: ["r", LZ("Pago pendiente", "Payment pending")], claimed: ["y", LZ("Dice que ya pagó", "Says they already paid")], paid: ["g", LZ("Pagado", "Paid")] };
  var REGF = "all", REGS = "";
  function regs(x) {
    Promise.all([K.rpc("ev_staff_regs", { p_id: x.event.id }), K.rpc("ev_staff_invited", { p_event: x.event.id }).catch(function () { return null; }), K.rpc("ev_staff_regs_people", { p_id: x.event.id }).catch(function () { return null; })]).then(function (res) {
      var G = res[0], INV = res[1];
      var lc = function (v) { return String(v || "").trim().toLowerCase(); };
      memMatch(G, res[2]);
      var elig = function (g, p) { return INV && !g.walkin && p.status === "active" && !p.minor && !p.member && !p.board && !!lc(p.email || (p.seq === 1 ? g.email : "")); };
      var invAt = function (g, p) { return INV && INV[lc(p.email || (p.seq === 1 ? g.email : ""))]; };
      var nAll = 0, nMem = 0, nNon = 0, toInv = 0;
      G.forEach(function (g) { (g.people || []).forEach(function (p) { if (p.status !== "active") return; nAll++; if (p.member || p.board) nMem++; else nNon++; if (elig(g, p) && p.in && !invAt(g, p)) toInv++; }); });
      var stOk = function (p) { return !REGS || (REGS === "in" ? p.status === "active" && p.in : REGS === "out" ? p.status === "active" && !p.in : p.status !== "active"); };
      var shown = function (p) { return stOk(p) && (REGF === "all" || (REGF === "mem" ? (p.member || p.board) : !(p.member || p.board))); };
      // Tablero de llegada: llegaron / faltan / cancelaron (se toca para filtrar la lista)
      var sIn = 0, sOut = 0, sOff = 0, sWalk = 0;
      G.forEach(function (g) { (g.people || []).forEach(function (p) { if (p.status !== "active") { sOff++; return; } if (p.in) { sIn++; if (g.walkin) sWalk++; } else sOut++; }); });
      var sTot = sIn + sOut, sPct = sTot ? Math.round(100 * sIn / sTot) : 0;
      var dash = '<div class="pe-live">' + [["in", xx("Llegaron", "Checked in"), sIn, sPct + "%" + (sWalk ? xx(" · " + sWalk + " sin registro", " · " + sWalk + " walk-in") : "")], ["out", xx("Faltan por llegar", "Not arrived yet"), sOut, xx("toque para ver quiénes", "tap to see who")], ["off", xx("Cancelaron", "Cancelled"), sOff, ""]].map(function (t) {
        return '<button type="button" class="pl ' + t[0] + (REGS === t[0] ? " on" : "") + '" data-rs="' + t[0] + '"><small>' + t[1] + "</small><b>" + t[2] + "</b><span>" + t[3] + "</span></button>"; }).join("") +
        '<div class="pl-bar"><i style="width:' + sPct + '%"></i></div>' + (REGS ? '<button type="button" class="pl-clr" data-rs="">' + xx("Ver todos ✕", "Show all ✕") + "</button>" : "") + "</div>";
      var P = [], act = 0, ad = 0, mi = 0, mem = 0, ch = {};
      G.forEach(function (g) { (g.people || []).forEach(function (p) { if (p.status === "active" && !g.walkin) { act++; if (p.minor) mi++; else ad++; if (p.member || p.board) mem++; } }); if (g.church && !g.walkin) ch[g.church.toLowerCase().trim()] = 1; });
      var cities = {}; G.forEach(function (g) { if (g.city && !g.walkin) cities[(g.city + "," + g.state).toLowerCase()] = 1; });
      var due = G.filter(function (g) { return g.pay === "pending" || g.pay === "claimed"; });
      var k = xx("<div class=\"pe-k\"><div class=\"nv\"><small>Registrados</small><b>", "<div class=\"pe-k\"><div class=\"nv\"><small>Registered</small><b>") + act + "</b><span>" + ad + xx(" adultos · ", " adults · ") + mi + xx(" menores</span></div><div><small>Registros</small><b>", " minors</span></div><div><small>Registrations</small><b>") + G.filter(function (g) { return !g.walkin; }).length + xx("</b><span>quienes llenaron la forma</span></div>", "</b><span>people who filled out the form</span></div>") +
        xx("<div><small>Miembros KAI</small><b>", "<div><small>KAI members</small><b>") + mem + "</b><span>" + (act - mem) + xx(" invitados no miembros</span></div><div><small>Iglesias</small><b>", " non-member guests</span></div><div><small>Churches</small><b>") + Object.keys(ch).length + xx("</b><span>de ", "</b><span>from ") + Object.keys(cities).length + xx(" ciudades</span></div></div>", " cities</span></div></div>");
      var rows = G.map(function (g) {
        var pay = PAY[g.pay], payh = g.courtesy ? xx("<span class=\"pe-pill b\">Cortesía · ", "<span class=\"pe-pill b\">Courtesy · ") + esc(g.courtesy) + "</span>" : pay ? '<span class="pe-pill ' + pay[0] + '">' + pay[1] + (g.pay !== "paid" ? " · " + money(g.total) : g.pay_method ? " · " + ({ zelle: "Zelle", cash: xx("efectivo", "cash"), zelle_door: xx("Zelle (puerta)", "Zelle (door)"), check: xx("cheque", "check"), card: xx("tarjeta", "card") }[g.pay_method] || g.pay_method) : "") + "</span>" : "";
        if (g.refund === "due") payh += xx(" <span class=\"pe-pill r\">Reembolso pendiente · ", " <span class=\"pe-pill r\">Refund pending · ") + money(g.total) + "</span>" + (x.can_pay ? ' <button class="st-mini" data-refund="' + g.group + '" data-amt="' + g.total + '" data-nm="' + esc(g.by) + xx("\">Marcar reembolsado</button>", "\">Mark refunded</button>") : "");
        if (g.refund === "done") payh += xx(" <span class=\"pe-pill s\">Reembolsado</span>", " <span class=\"pe-pill s\">Refunded</span>");
        if ((g.pay === "pending" || g.pay === "claimed") && x.can_pay) payh += ' <button class="st-mini" data-pay="' + g.group + '" data-amt="' + g.total + '" data-nm="' + esc(g.by) + xx("\">Registrar pago</button>", "\">Record payment</button>");
        return (g.people || []).filter(shown).map(function (p) {
          var tp = g.walkin ? xx("<span class=\"pe-pill w\">Sin registro</span>", "<span class=\"pe-pill w\">Walk-in</span>") : p.board ? '<span class="pe-pill y">Board</span>' : p.member ? xx("<span class=\"pe-pill y\">Miembro</span>", "<span class=\"pe-pill y\">Member</span>") : xx("<span class=\"pe-pill s\">No miembro</span>", "<span class=\"pe-pill s\">Non-member</span>");
          if (elig(g, p)) { var ia = invAt(g, p); tp += ia ? '<small class="pe-inv">' + xx("Invitación enviada ✓ ", "Invite sent ✓ ") + esc(new Date(ia).toLocaleDateString(xx("es-US", "en-US"), { day: "numeric", month: "short" })) + "</small>" : '<button class="st-mini pe-invb" data-inv="' + p.id + '">' + xx("Invitar a ser miembro", "Invite to join") + "</button>"; }
          var em = p.email || (p.seq === 1 ? g.email : "") || "", ph = KPH(p.phone || (p.seq === 1 ? g.phone : "") || "");
          if (em && em.indexOf("@") < 0 && em.replace(/\D/g, "").length >= 7) { if (!ph) ph = KPH(em); em = ""; }   // teléfono escrito en el campo del correo
          var ct = em || ph ? '<span class="pe-ct"> · ' + (em ? '<a href="mailto:' + esc(em) + '">' + esc(em) + "</a>" : "") + (em && ph ? " · " : "") + (ph ? '<a href="tel:' + esc(ph.replace(/[^\d+]/g, "")) + '">' + esc(ph) + "</a>" : "") + "</span>" : "";
          var okp = p.status === "active" && p.in ? ' <span class="pe-okp">✓ ' + xx("Llegó ", "In ") + esc(ltime(p.in)) + "</span>" : "";
          var who = p.seq === 1 ? "<b>" + esc(p.name) + "</b>" + okp + ' <span class="pe-rn">' + esc(g.reg_no || "") + "</span><small>" + ct.replace(/^<span class="pe-ct"> · /, '<span class="pe-ct">') + (g.comments ? ' · <span title="' + esc(g.comments) + '">💬 ' + esc(g.comments.slice(0, 40)) + (g.comments.length > 40 ? "…" : "") + "</span>" : "") + "</small>" : "<b>" + esc(p.name) + "</b>" + okp + "<small>" + (ct ? ct.replace(/^<span class="pe-ct"> · /, '<span class="pe-ct">') : xx("Invitado(a) de ", "Guest of ") + esc(g.by)) + (p.minor ? xx(" · menor", " · minor") : "") + "</small>";
          return '<tr class="' + (p.seq > 1 ? "gs" : "") + (p.status !== "active" ? " off" : "") + '"><td>' + who + "</td><td>" + (p.seq === 1 ? esc([g.city, g.state].filter(Boolean).join(", ")) + (g.church ? "<small>" + esc(g.church) + "</small>" : "") : "") + "</td><td>" + tp + "</td><td>" +
            (p.status !== "active" ? xx("<span class=\"pe-pill s\">Canceló</span>", "<span class=\"pe-pill s\">Cancelled</span>") : p.email ? (p.mailed ? xx("✓ enviado", "✓ sent") : xx("en cola", "queued")) : p.minor ? "—" : xx("sin correo", "no email")) + "</td><td>" + (p.seq === 1 ? payh : "") + '</td><td class="' + (p.in ? "ck" : "nn") + '">' + (p.in ? "✓ " + esc(ltime(p.in)) : p.status === "active" && x.can_edit ? '<button class="pe-x" data-cancel="' + p.id + xx("\" title=\"Cancelar registro\">Cancelar</button>", "\" title=\"Cancel registration\">Cancel</button>") : "—") + "</td></tr>";
        }).join("");
      }).join("");
      var rd = G.filter(function (g) { return g.refund === "due"; });
      if (rd.length) k += '<div class="pe-due-box">↩️ <b>' + rd.length + xx("</b> reembolso(s) pendiente(s) por ", "</b> refund(s) pending for ") + money(rd.reduce(function (a, g) { return a + (+g.total); }, 0)) + xx(". Devuelva el dinero por Zelle a cada persona y márquelo aquí.</div>", ". Return the money by Zelle to each person and mark it here.</div>");
      tabPut(dash + k + (due.length && x.can_pay ? '<div class="pe-due-box">💵 <b>' + due.length + xx("</b> registro(s) con pago pendiente por ", "</b> registration(s) with payment pending for ") + money(due.reduce(function (a, g) { return a + (+g.total); }, 0)) + xx(". Revise que el pago llegó a la cuenta de Zelle y confírmelo aquí; la persona recibe su confirmación con los QR.</div>", ". Check that the payment arrived in the Zelle account and confirm it here; the person receives their confirmation with the QR codes.</div>") : "") +
        '<div class="pe-bar"><div class="pe-rf">' + [["all", xx("Todos", "All"), nAll], ["mem", xx("Miembros y Board", "Members & Board"), nMem], ["non", xx("No miembros", "Non-members"), nNon]].map(function (f) { return '<button type="button" data-rf="' + f[0] + '"' + (REGF === f[0] ? ' class="on"' : "") + ">" + f[1] + " <span>" + f[2] + "</span></button>"; }).join("") + '</div><div class="pe-acts">' + (toInv ? '<button class="btn sm navy" id="pe-invall">' + xx("Invitar a los que llegaron (", "Invite those who came (") + toInv + ")</button>" : "") + '<button class="pe-xl" id="pe-xls" type="button"><svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>' + xx("Exportar Excel", "Export to Excel") + '</button><a class="pe-cib' + ((function (d) { var t = new Date(); return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate(); })(new Date(x.event.starts_at)) ? ' today' : '') + '" href="#/checkin/' + esc(x.event.slug) + '"><svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L19.5 7"/></svg>' + xx("Abrir check-in", "Open check-in") + '<em>' + xx("Hoy", "Today") + '</em></a></div></div>' +
        (G.length ? xx("<div class=\"pe-tw\"><table class=\"pe\"><tr><th>Nombre</th><th>Ciudad</th><th>Tipo</th><th>Correo</th><th>Pago</th><th>Llegó</th></tr>", "<div class=\"pe-tw\"><table class=\"pe\"><tr><th>Name</th><th>City</th><th>Type</th><th>Email</th><th>Payment</th><th>Arrived</th></tr>") + rows + "</table></div>" : xx("<div class=\"pe-empty\">Todavía no hay registros.</div>", "<div class=\"pe-empty\">No registrations yet.</div>")));
      $$("[data-pay]").forEach(function (b) {
        b.onclick = function () {
          var ov = K.modal(xx("<h3>Registrar pago</h3><div class=\"bd\"><p><b>", "<h3>Record payment</h3><div class=\"bd\"><p><b>") + esc(b.dataset.nm) + "</b> · " + money(b.dataset.amt) + "</p>" +
            xx("<div class=\"st-f\"><small>¿Cómo pagó?</small>", "<div class=\"st-f\"><small>How did they pay?</small>") + '<div class="rad" id="zp-mt"><button type="button" data-v="zelle" class="on">Zelle</button><button type="button" data-v="cash">' + xx("Efectivo", "Cash") + '</button><button type="button" data-v="check">' + xx("Cheque", "Check") + "</button></div></div>" +
            xx("<div class=\"st-f\"><small>Referencia (opcional): número de Zelle o de cheque</small><input class=\"st-in\" id=\"zp-ref\"></div><ul style=\"margin:14px 0\"><li>Confirme que el pago ya se recibió.</li><li>En la lista del check-in aparecerá como <b>Pagado</b>.</li></ul><p class=\"st-msg\" id=\"zp-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>Cancelar</button><button class=\"btn gold\" id=\"zp-go\">Sí, se recibió ", "<div class=\"st-f\"><small>Reference (optional): Zelle or check number</small><input class=\"st-in\" id=\"zp-ref\"></div><ul style=\"margin:14px 0\"><li>Confirm the payment has been received.</li><li>It will show as <b>Paid</b> on the check-in list.</li></ul><p class=\"st-msg\" id=\"zp-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>Cancel</button><button class=\"btn gold\" id=\"zp-go\">Yes, received ") + money(b.dataset.amt) + "</button></div></div>");
          var MT = "zelle"; $$("#zp-mt button", ov).forEach(function (z) { z.onclick = function () { MT = z.dataset.v; $$("#zp-mt button", ov).forEach(function (y) { y.classList.toggle("on", y === z); }); }; });
          $("#zp-go", ov).onclick = function () { this.disabled = true; K.rpc("ev_staff_pay_confirm", { p_group: b.dataset.pay, p_ref: $("#zp-ref", ov).value.trim() || null, p_method: MT }).then(function () { if (window.KAIEV_KICK) KAIEV_KICK(); ov.remove(); K.toast(xx("Pago registrado", "Payment recorded")); regs(x); }).catch(function (e) { $("#zp-m", ov).textContent = K.errMsg(e); }); };
        };
      });
      $$("[data-refund]").forEach(function (b) {
        b.onclick = function () {
          if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = xx("¿Ya devolvió ", "Did you already return ") + money(b.dataset.amt) + xx("? Confirmar", "? Confirm"); return; }
          b.disabled = true; K.rpc("ev_staff_refund", { p_group: b.dataset.refund }).then(function () { K.toast(xx("Reembolso registrado", "Refund recorded")); regs(x); }).catch(function (e) { K.toast(err(e), true); });
        };
      });
      $$("[data-cancel]").forEach(function (b) { b.onclick = function () { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = xx("¿Seguro?", "Are you sure?"); return; } b.disabled = true; K.rpc("ev_staff_cancel", { p_reg: b.dataset.cancel }).then(function () { regs(x); }).catch(function (e) { K.toast(K.errMsg(e), true); }); }; });
      var xb = $("#pe-xls"); if (xb) xb.onclick = function () { exportCsv(x.event, G); };
      $$("[data-rf]").forEach(function (b) { b.onclick = function () { REGF = b.dataset.rf; regs(x); }; });
      $$("[data-rs]").forEach(function (b) { b.onclick = function () { REGS = REGS === b.dataset.rs ? "" : b.dataset.rs; regs(x); setTimeout(function () { var t = $(".pe-tw"); if (REGS && t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }; });
      var sent = function (n) { if (window.KAIEV_KICK) KAIEV_KICK(); K.toast(n ? xx("Invitación enviada", "Invitation sent") + (n > 1 ? " (" + n + ")" : "") : xx("Ya se le había enviado", "It had already been sent")); regs(x); };
      $$("[data-inv]").forEach(function (b) { b.onclick = function () { b.disabled = true; K.rpc("ev_staff_invite", { p_event: x.event.id, p_regs: [b.dataset.inv] }).then(sent).catch(function (e) { b.disabled = false; K.toast(K.errMsg(e), true); }); }; });
      var ia = $("#pe-invall"); if (ia) ia.onclick = function () {
        if (!ia.dataset.armed) { ia.dataset.armed = 1; ia.textContent = xx("¿Enviar la invitación a ", "Send the invitation to ") + toInv + xx(" persona(s)? Confirmar", " person(s)? Confirm"); return; }
        ia.disabled = true; K.rpc("ev_staff_invite", { p_event: x.event.id, p_regs: null }).then(sent).catch(function (e) { ia.disabled = false; K.toast(K.errMsg(e), true); });
      };
    }).catch(function (e) { tabPut('<p class="st-msg">' + esc(K.errMsg(e)) + "</p>"); });
  }
  // Miembros y Board: si el correo coincide con un miembro, se agrega su número de credencial y su teléfono
  function memMatch(G, MM) {
    if (!MM) return;
    (G || []).forEach(function (g) { (g.people || []).forEach(function (p) {
      var em = String(p.email || (p.seq === 1 ? g.email : "") || "").trim().toLowerCase(), m = em && MM[em]; if (!m) return;
      p.cred = m.cred || ""; if (!p.board) p.member = true;
      if (!p.phone && !(p.seq === 1 && g.phone) && m.phone) p.phone = m.phone;
    }); });
  }
  function exportCsv(e, G) {
    var rows = [[xx("Registro", "Registration"), xx("Nombre", "Name"), xx("Tipo", "Type"), xx("Credencial", "Credential"), xx("Menor", "Minor"), xx("Correo", "Email"), xx("Teléfono", "Phone"), xx("Iglesia", "Church"), xx("Ciudad", "City"), xx("Estado", "State"), xx("Registró", "Registered by"), xx("Pago", "Payment"), xx("Total del grupo", "Group total"), xx("Cortesía", "Courtesy"), xx("Estado", "State"), xx("Llegó", "Arrived"), xx("Comentarios", "Comments")]];
    G.forEach(function (g) { (g.people || []).forEach(function (p) {
      rows.push([g.reg_no, p.name, g.walkin ? xx("Sin registro", "Walk-in") : p.board ? "Board" : p.member ? xx("Miembro", "Member") : xx("No miembro", "Non-member"), p.cred || "", p.minor ? xx("Sí", "Yes") : "", p.email || (p.seq === 1 ? g.email : "") || "", KPH(p.phone || (p.seq === 1 ? g.phone || "" : "")), g.church || "", g.city || "", g.state || "", g.by,
        g.pay === "paid" ? xx("Pagado (", "Paid (") + ({ zelle: "Zelle", cash: xx("efectivo", "cash"), check: xx("cheque", "check"), zelle_door: "Zelle" }[g.pay_method] || g.pay_method || "") + ")" : g.pay === "free" ? xx("Sin costo", "No cost") : xx("Pendiente", "Pending"), p.seq === 1 ? g.total : "", g.courtesy || "", p.status === "active" ? xx("Activo", "Active") : xx("Canceló", "Cancelled"), p.in ? ltime(p.in) : "", p.seq === 1 ? g.comments || "" : ""]);
    }); });
    var csv = "﻿" + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? "" : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = (e.slug || "evento") + "-registrados.csv"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 400);
  }

  function team(x) {
    var e = x.event, byTask = {};
    (x.staff || []).forEach(function (s) { (byTask[s.task] = byTask[s.task] || []).push(s.name); });
    var t = Object.keys(byTask).length ? Object.keys(byTask).map(function (k) { return '<div class="asg"><b>' + esc(k) + '</b><div class="chips">' + byTask[k].map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") + "</div></div>"; }).join("") : xx("<p class=\"st-muted\">Nadie asignado todavía.", "<p class=\"st-muted\">No one assigned yet.") + (x.can_edit ? ' <a href="#/staff/event/' + e.id + xx("/edit\">Asignar equipo</a>", "/edit\">Assign team</a>") : "") + "</p>";
    var link = SITE + "/checkin/" + e.slug;
    var ci = xx("<div class=\"pe-sec\"><h3>Check-in</h3><div class=\"in\"><p class=\"st-muted\" style=\"margin:0 0 10px\">El equipo entra con su login. Los voluntarios usan el enlace y el PIN; el PIN solo sirve el día del evento.</p>", "<div class=\"pe-sec\"><h3>Check-in</h3><div class=\"in\"><p class=\"st-muted\" style=\"margin:0 0 10px\">The team signs in with their login. Volunteers use the link and the PIN; the PIN only works on the day of the event.</p>") +
      (e.checkin_pin ? '<div class="pin"><code>' + esc(e.checkin_pin) + xx("</code><p>PIN para voluntarios · ", "</code><p>Volunteer PIN · ") + esc(ldate(e.starts_at)) + "</p></div>" : "") +
      xx("<div class=\"pe-f\"><small>Enlace del check-in</small><div class=\"i lk\"><span>", "<div class=\"pe-f\"><small>Check-in link</small><div class=\"i lk\"><span>") + esc(link.replace(/^https?:\/\//, "")) + '</span><button class="st-mini" data-copy="' + esc(link) + '">' + xx("Copiar", "Copy") + "</button></div></div></div></div>";
    var paidEv = (+e.price_adult || 0) > 0 || (+e.price_child || 0) > 0;
    var cty = x.courtesy ? xx("<div class=\"pe-sec\"><h3>Enlaces de cortesía del Board</h3><div class=\"in\">", "<div class=\"pe-sec\"><h3>Board courtesy links</h3><div class=\"in\">") + (paidEv ? xx("<p class=\"st-muted\" style=\"margin:0 0 10px\">Cada miembro del Board tiene su enlace. Quien se registre con él no paga (hasta ", "<p class=\"st-muted\" style=\"margin:0 0 10px\">Each Board member has their own link. Whoever registers with it doesn't pay (up to ") + esc(e.courtesy_per_board) + xx(" personas por enlace). Al publicar el evento se envía por correo a cada uno.</p>", " people per link). When the event is published, it is emailed to each of them.</p>") : xx("<p class=\"st-muted\" style=\"margin:0 0 10px\">Este evento es gratis; los enlaces de cortesía no son necesarios.</p>", "<p class=\"st-muted\" style=\"margin:0 0 10px\">This event is free; courtesy links aren't needed.</p>")) +
      xx("<table class=\"pe sm\"><tr><th>Board</th><th>Usados</th><th></th></tr>", "<table class=\"pe sm\"><tr><th>Board</th><th>Used</th><th></th></tr>") + x.courtesy.map(function (c) {
        var url = SITE + "/ev/" + e.slug + "?c=" + c.code;
        return "<tr><td><b>" + esc(c.name) + "</b><small>" + esc(c.email || xx("sin correo registrado", "no email on file")) + "</small></td><td>" + (c.code ? c.used + xx(" de ", " of ") + c.max : "—") + "</td><td>" + (c.code ? '<button class="st-mini" data-copy="' + esc(url) + xx("\">Copiar enlace</button>", "\">Copy link</button>") : "") + "</td></tr>";
      }).join("") + "</table></div></div>" : "";
    tabPut(xx("<div class=\"pe-two\"><div><div class=\"pe-sec\"><h3>Equipo asignado</h3><div class=\"in\">", "<div class=\"pe-two\"><div><div class=\"pe-sec\"><h3>Assigned team</h3><div class=\"in\">") + t + "</div></div>" + ci + "</div><div>" + cty + '<div id="pe-vols"></div></div></div>');
    $$("[data-copy]").forEach(function (b) { b.onclick = function () { copy(b.dataset.copy, b); }; });
    volBox(e);
  }
  // Voluntarios del evento (se registran en la página del evento con «Voluntario» o los agrega el equipo)
  var VOL_A = { "Recepción": "Welcome desk", "Cocina": "Kitchen", "Alabanza": "Worship", "Estacionamiento": "Parking", "Niños": "Children", "Otro": "Other" };
  function volBox(e) {
    var box = $("#pe-vols"); if (!box) return;
    var paidEv = (+e.price_adult || 0) > 0 || (+e.price_child || 0) > 0, link = SITE + "/ev/" + e.slug + "?as=vol";
    K.rpc("staff_volunteers", { p_event: e.id }).then(function (L) {
      L = L || [];
      if (!e.accept_vol && !L.length) { box.innerHTML = '<div class="pe-sec"><h3>' + xx("Voluntarios", "Volunteers") + '</h3><div class="in"><p class="st-muted" style="margin:0">' + xx("Este evento no recibe voluntarios todavía.", "This event is not accepting volunteers yet.") + ' <a class="iv-btn ln" style="margin-left:8px;text-decoration:none" href="#/staff/event/' + e.id + '/edit">' + xx("Recibir voluntarios", "Accept volunteers") + "</a>" + "</p></div></div>"; return; }
      var nPend = L.filter(function (v) { return v.status === "pending"; }).length, nIn = L.filter(function (v) { return v.arrived; }).length;
      L.sort(function (a, b) { return (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || String(a.name).localeCompare(String(b.name)); });
      box.innerHTML = '<div class="pe-sec pe-vol"><h3>' + xx("Voluntarios", "Volunteers") + " <small>" + L.length + xx(L.length === 1 ? " registrado" : " registrados", " signed up") + (nIn ? " · " + nIn + xx(" llegaron", " arrived") : "") + (nPend ? ' · <em class="pv-p">' + nPend + xx(" por confirmar", " to confirm") + "</em>" : "") + '</small></h3><div class="in">' +
        '<div class="pv-act">' + (e.accept_vol ? '<button class="st-mini" data-copy="' + esc(link) + '">' + xx("Copiar enlace para voluntarios", "Copy volunteer link") + "</button>" : "") + '<button class="st-mini" id="pv-add">+ ' + xx("Agregar voluntario", "Add volunteer") + "</button></div>" +
        (paidEv && e.accept_vol ? '<p class="st-muted pv-tip">' + xx("Evento con costo: los que se registran en la página quedan «por confirmar» hasta que alguien del equipo los confirme. Al confirmar, les llega su correo.", "Paid event: people who sign up on the page stay “to confirm” until someone on the team confirms them. They get their email when confirmed.") + "</p>" : "") +
        (L.length ? '<div class="pv-list">' + L.map(function (v) {
          return '<div class="pv-r' + (v.status === "pending" ? " p" : "") + '" data-id="' + esc(v.id) + '"><div class="pv-n"><b>' + esc(v.name) + "</b><span>" + esc([v.area ? xx(v.area, VOL_A[v.area] || v.area) : "", v.church].filter(Boolean).join(" · ")) + "</span>" +
            (v.phone || v.email ? '<span class="pv-c">' + (v.phone ? '<a href="tel:' + esc(String(v.phone).replace(/[^\d+]/g, "")) + '">' + esc(KPH(v.phone)) + "</a>" : "") + (v.email ? '<a href="mailto:' + esc(v.email) + '">' + esc(v.email) + "</a>" : "") + "</span>" : "") + "</div>" +
            '<div class="pv-s">' + (v.status === "pending" ? '<button class="btn gold sm" data-va="confirm">' + xx("Confirmar", "Confirm") + "</button>" :
              v.arrived ? '<button class="pv-in" data-va="unarrive" title="' + xx("Quitar llegada", "Undo arrival") + '">✓ ' + xx("Llegó ", "Arrived ") + esc(la(v.arrived, { hour: "numeric", minute: "2-digit" })) + "</button>" : '<button class="st-mini" data-va="arrived">' + xx("Marcar llegada", "Mark arrived") + "</button>") +
            '<button class="pv-x" data-va="remove" title="' + xx("Quitar", "Remove") + '" aria-label="' + xx("Quitar", "Remove") + '">×</button></div></div>';
        }).join("") + "</div>" : '<p class="st-muted" style="margin:10px 0 0">' + xx("Todavía no hay voluntarios. Comparta el enlace o agréguelos aquí.", "No volunteers yet. Share the link or add them here.") + "</p>") + "</div></div>";
      $$("[data-copy]", box).forEach(function (b) { b.onclick = function () { copy(b.dataset.copy, b); }; });
      $$("[data-va]", box).forEach(function (b) {
        b.onclick = function () {
          var r = b.closest(".pv-r"), act = b.dataset.va, nm = $("b", r).textContent;
          function go() { b.disabled = true; K.rpc("staff_volunteer_act", { p_id: r.dataset.id, p_act: act }).then(function () { K.toast(act === "confirm" ? xx("Confirmado. Le llegará su correo.", "Confirmed. They'll get their email.") : act === "remove" ? xx("Voluntario quitado", "Volunteer removed") : xx("Guardado", "Saved")); volBox(e); }).catch(function (er) { b.disabled = false; K.toast(K.errMsg(er), true); }); }
          if (act !== "remove") return go();
          var ov = K.modal("<h3>" + xx("Quitar voluntario", "Remove volunteer") + '</h3><div class="bd"><p style="margin:0 0 16px"><b>' + esc(nm) + "</b> " + xx("ya no aparecerá en la lista de voluntarios de este evento.", "will no longer appear in this event's volunteer list.") + '</p><div class="ft"><button class="btn navy" data-close>' + xx("Cancelar", "Cancel") + '</button><button class="btn gold" id="pv-rm">' + xx("Quitar", "Remove") + "</button></div></div>");
          $("#pv-rm", ov).onclick = function () { ov.remove(); go(); };
        };
      });
      $("#pv-add", box).onclick = function () {
        var ov = K.modal("<h3>" + xx("Agregar voluntario", "Add volunteer") + '</h3><div class="bd pv-form"><div class="g2"><input class="st-in" name="first_name" placeholder="' + xx("Nombre", "First name") + '"><input class="st-in" name="last_name" placeholder="' + xx("Apellido", "Last name") + '"></div>' +
          '<div class="g2"><input class="st-in" name="phone" type="tel" placeholder="' + xx("Teléfono (opcional)", "Phone (optional)") + '"><input class="st-in" name="email" type="email" placeholder="' + xx("Correo (opcional)", "Email (optional)") + '"></div>' +
          '<input class="st-in" name="church" placeholder="' + xx("Iglesia (opcional)", "Church (optional)") + '"><select class="st-in" name="area"><option value="">' + xx("¿En qué va a servir?", "Where will they serve?") + "</option>" + Object.keys(VOL_A).map(function (a) { return '<option value="' + esc(a) + '">' + xx(a, VOL_A[a]) + "</option>"; }).join("") + "</select>" +
          '<p class="st-muted" style="margin:0">' + xx("Queda confirmado. Si tiene correo, le llega su confirmación.", "They are confirmed right away. If they have an email, they get their confirmation.") + '</p><p class="st-msg" id="pv-m"></p><div class="ft"><button class="btn navy" data-close>' + xx("Cancelar", "Cancel") + '</button><button class="btn gold" id="pv-go">' + xx("Agregar", "Add") + "</button></div></div>");
        $("#pv-go", ov).onclick = function () {
          var g = function (n) { var el = $("[name=" + n + "]", ov); return el ? el.value.trim() : ""; }, bt = this;
          if (!g("first_name") || !g("last_name")) { $("#pv-m", ov).textContent = xx("Escriba nombre y apellido.", "Enter first and last name."); return; }
          bt.disabled = true;
          K.rpc("staff_volunteer_add", { p_event: e.id, p: { first_name: g("first_name"), last_name: g("last_name"), phone: g("phone"), email: g("email"), church: g("church"), area: g("area"), lang: K.lang ? K.lang() : "es" } })
            .then(function () { ov.remove(); K.toast(xx("Voluntario agregado", "Volunteer added")); volBox(e); })
            .catch(function (er) { bt.disabled = false; $("#pv-m", ov).textContent = K.errMsg(er); });
        };
      };
    }).catch(function () { box.innerHTML = ""; });
  }

  /* Reporte ejecutivo de una hoja (para el presidente del evento): se imprime o se guarda como PDF. */
  // Reporte ejecutivo (v3): una hoja moderna para el presidente del evento.
  // Aplicaciones de prueba que no se cuentan (Ismael y María Uribe).
  var XR_TEST = ["ismael uribe", "maria uribe"];
  function xrApps(e, closeD) {
    var norm = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); };
    var day = function (d) { try { return new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); } catch (z) { return ""; } };
    var d0 = day(e.starts_at), d1 = day(closeD), all = [];
    function page(n) {
      return K.rpc("staff_apps", { p_status: null, p_q: null, p_offset: n * 25 }).then(function (r) {
        var rows = (r && r.rows) || []; all = all.concat(rows);
        var older = rows.some(function (a) { return day(a.created_at) < d0; });
        return rows.length === 25 && !older && n < 7 ? page(n + 1) : all;
      });
    }
    return page(0).then(function (rows) {
      var L = rows.filter(function (a) { var d = day(a.created_at), nm = norm((a.first_name || "") + " " + (a.last_name || "")), cn = norm(a.cred_name); return d >= d0 && d <= d1 && XR_TEST.indexOf(nm) < 0 && !XR_TEST.some(function (t) { return cn.indexOf(t) >= 0; }); });
      var nos = {}; L.forEach(function (a) { nos[a.app_no] = 1; });
      var pair = L.filter(function (a) { return (a.spouse || []).some(function (s) { return nos[s.app_no]; }); }).length;
      return Promise.all(L.map(function (a) { return K.rpc("staff_prepay_get", { p_app: a.id }).catch(function () { return null; }); })).then(function (P) {
        var paid = 0, amt = 0;
        L.forEach(function (a, i) { var p = P[i]; if (p || a.status === "approved" && a.paid) { paid++; amt += +(p ? p.amount : a.fee) || 0; } });
        return { due: L.reduce(function (t, a) { return t + (+a.fee || 0); }, 0), n: L.length, same: L.filter(function (a) { return day(a.created_at) === d0; }).length, couples: Math.floor(pair / 2), paid: paid, amt: amt };
      });
    });
  }
  // Pestaña "Fotos": subir fotos del evento e invitar fotógrafos (las fotos van al Google Drive de KAI: KAI / Event Pics)
  var PH_MAX = 50;
  function photoRules() {
    return '<div class="pf-rules"><b>' + xx("Formatos y tamaño", "Formats and size") + "</b><ul>" +
      "<li>" + xx("Fotos de <b>iPhone</b> y de <b>Android</b>, tal como salen del celular (JPG, HEIC), y también PNG o WebP.", "Photos from <b>iPhone</b> and <b>Android</b>, just as they come from the phone (JPG, HEIC), plus PNG or WebP.") + "</li>" +
      "<li>" + xx("Hasta <b>" + PH_MAX + " fotos a la vez</b>. Si tiene más, súbalas en varias tandas.", "Up to <b>" + PH_MAX + " photos at a time</b>. If you have more, upload them in several rounds.") + "</li>" +
      "<li>" + xx("Se guardan en alta calidad (2560 px), suficiente para redes sociales, presentaciones y el anuario.", "They are saved in high quality (2560 px), enough for social media, slides and the yearbook.") + "</li>" +
      "<li>" + xx("Solo fotos; los videos no se suben aquí.", "Photos only; videos are not uploaded here.") + "</li></ul></div>";
  }
  // Pestaña "Seguimiento": a quién llamar después del evento, quién le toca, qué dijeron (historial)
  var FU_COUPLES = [
    { k: "guerra", n: "Alan y María Guerra", en: "Alan & María Guerra", e: ["alan@kaie44.org", "mariag@kaie44.org"] },
    { k: "ramirez", n: "José Luis y Sylvia Ramírez", en: "José Luis & Sylvia Ramírez", e: ["joseluis@kaie44.org", "sylvia@kaie44.org"] },
    { k: "uribe", n: "Ismael y María Uribe", en: "Ismael & María Uribe", e: ["ismael@kaie44.org", "mariau@kaie44.org"] },
    { k: "ballon", n: "Andy y Laura Ballon", en: "Andy & Laura Ballon", e: ["andy@kaie44.org", "sweetlady_619@icloud.com"] }
  ];
  var FU_ST = { pending: ["Por contactar", "To contact", "p"], contacted: ["Contactado", "Contacted", "c"], interested: ["Interesado", "Interested", "i"], later: ["Ahora no, después", "Not now, later", "l"], will_apply: ["Va a aplicar", "Will apply", "w"], declined: ["No le interesa", "Not interested", "d"], applied: ["Aplicó", "Applied", "a"], noanswer: ["No contestó", "No answer", "n"] };
  var FU_OUT = [["interested", "Contestó · Interesado", "Answered · Interested"], ["will_apply", "Contestó · Va a llenar la aplicación", "Answered · Will fill out the application"], ["later", "Contestó · Ahora no, después", "Answered · Not now, later"], ["declined", "No le interesa", "Not interested"], ["noanswer", "No contestó / dejé mensaje", "No answer / left message"]];
  function fuPlus(days, months) { var d = new Date(); if (months) d.setMonth(d.getMonth() + months); else d.setDate(d.getDate() + days); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fuToday() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var FU_KIND = { call: ["Llamada", "Call"], text: ["Texto", "Text"], email: ["Correo", "Email"], visit: ["En persona", "In person"], note: ["Nota", "Note"] };
  var FU_CAT = [["unpaid", "Aplicaron y falta su pago", "Applied, payment pending", "Llamar para ayudarles a completar su pago.", "Call to help them complete their payment."], ["guest", "Vinieron y no han aplicado", "Attended, have not applied", "Agradecer su visita e invitarles a ser miembros.", "Thank them for coming and invite them to become members."], ["paid", "Ya aplicaron y pagaron", "Applied and paid", "Solo una llamada de bienvenida.", "Just a welcome call."], ["noshow", "Se registraron y no llegaron", "Registered, did not attend", "Decirles que les extrañamos e invitarles al próximo evento.", "Tell them we missed them and invite them to the next event."]];
  var FUF = null, FUS = "pend";
  // Etapa de cada familia: por contactar, ya contactada o ya aplicó (los que aplicaron sin pagar siguen "por contactar" hasta que alguien anote la llamada).
  function fuStage(i) {
    if (i.cat === "paid") return "app";
    if (i.callback_on && String(i.callback_on).slice(0, 10) <= fuToday()) return "pend";
    if ((i.notes || []).some(function (n) { return n.kind !== "assign" && n.status !== "noanswer"; }) || /^(contacted|interested|later|declined)$/.test(i.status)) return "done";
    if (i.cat === "unpaid") return "pend";
    return i.status === "applied" ? "app" : "pend";
  }
  function followTab(x) {
    var e = x.event, bd = $("#pe-tab");
    var me = String(((K.me && K.me()) || {}).email || "").toLowerCase();
    var mine = FU_COUPLES.filter(function (c) { return c.e.indexOf(me) >= 0; })[0];
    var cn = function (k) { var c = FU_COUPLES.filter(function (z) { return z.k === k; })[0]; return c ? xx(c.n, c.en) : ""; };
    var stl = function (s) { var v = FU_ST[s] || FU_ST.pending; return xx(v[0], v[1]); };
    var dl = new Date(new Date(e.starts_at).getTime() + 48 * 3600e3);
    var fdt = function (d) { return la(d, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); };
    var tel = function (p) { return String(p || "").replace(/[^\d+]/g, ""); };
    var myName = String(((K.me && K.me()) || {}).name || "").trim();
    function smsText(i, first) {
      var en = String(i.lang || "").slice(0, 2) === "en", ev = en ? (e.title_en || e.title) : (e.title || e.title_en), who = myName ? (en ? "this is " + myName + " from KAI" : "le saluda " + myName + " de KAI") : (en ? "this is the KAI team" : "le saluda el equipo de KAI");
      var hi = (en ? "Hi " : "Hola ") + (first || "") + ", " + who + ". ";
      if (i.cat === "unpaid") return hi + (en ? "Thank you for submitting your membership application! I'm reaching out to help you complete your payment. Do you have a moment to talk? Blessings!" : "¡Gracias por llenar su aplicación de membresía! Le escribo para ayudarle a completar su pago. ¿Tiene un momento para hablar? ¡Bendiciones!");
      if (i.cat === "noshow") return hi + (en ? "We missed you at " + ev + ". We hope to see you at our next event. Blessings!" : "Le extrañamos en " + ev + ". Esperamos verle en nuestro próximo evento. ¡Bendiciones!");
      return hi + (en ? "Thank you for joining us at " + ev + ". It was a blessing to have you! If you'd like to be part of Kingdom Alliance International, you can apply here: https://kaie44.org/apply Blessings!" : "Gracias por acompañarnos en " + ev + ". ¡Fue una bendición tenerle! Si desea ser parte de Kingdom Alliance International, puede aplicar aquí: https://kaie44.org/apply ¡Bendiciones!");
    }
    function load() {
      K.rpc("staff_followup_list", { p_event: e.id }).then(function (L) {
        L = L || [];
        var act = L.filter(function (i) { return i.cat !== "paid"; });
        var cnt = function (f) { return act.filter(f).length; };
        var nUn = cnt(function (i) { return !i.owner; }), nMine = mine ? cnt(function (i) { return i.owner === mine.k; }) : 0;
        if (FUF === null) FUF = nMine ? "mine" : "all";
        var who = function (i) { return FUF === "mine" ? mine && i.owner === mine.k : FUF === "none" ? !i.owner && i.cat !== "paid" : true; };
        var inScope = L.filter(who), sc = function (st) { return inScope.filter(function (i) { return fuStage(i) === st; }).length; };
        var nPend = sc("pend"), nDone = sc("done"), nApp = sc("app"), nInt = inScope.filter(function (i) { return fuStage(i) === "done" && i.status === "interested"; }).length;
        var left = dl.getTime() - Date.now(), hrs = Math.round(Math.abs(left) / 3600e3);
        var show = function (i) { return who(i) && (FUS === "all" || fuStage(i) === FUS); };
        function card(i) {
          var ppl = (i.people || []).filter(function (p) { return !p.minor; });
          var names = ppl.map(function (p) { return p.name; }).join(xx(" y ", " & "));
          var isPh = function (v) { v = String(v || ""); return v.indexOf("@") < 0 && v.replace(/\D/g, "").length >= 7; };   // teléfono escrito en el campo del correo
          var phones = [], seen = {}; [i.phone].concat(ppl.map(function (p) { return p.phone; }), [i.email].concat(ppl.map(function (p) { return p.email; })).filter(isPh)).forEach(function (p) { var t = tel(p); if (t && !seen[t]) { seen[t] = 1; phones.push(p); } });
          var emails = [], se = {}; [i.email].concat(ppl.map(function (p) { return p.email; })).forEach(function (m) { m = String(m || "").trim(); if (m && m.indexOf("@") > 0 && !se[m.toLowerCase()]) { se[m.toLowerCase()] = 1; emails.push(m); } });
          var st = FU_ST[i.status] || FU_ST.pending;
          var tries = (i.notes || []).filter(function (n) { return n.status === "noanswer"; }).length;
          var cb = i.callback_on ? String(i.callback_on).slice(0, 10) : "";
          var extra = (tries ? '<i class="warn">' + tries + xx(tries === 1 ? " intento sin respuesta" : " intentos sin respuesta", tries === 1 ? " try, no answer" : " tries, no answer") + "</i>" : "") +
            (cb ? '<i class="' + (cb <= fuToday() ? "due" : "cb") + '">' + (cb <= fuToday() ? (i.status === "will_apply" && !(i.apps || []).length ? xx("📅 Prometió aplicar · darle seguimiento", "📅 Promised to apply · follow up") : xx("📅 Volver a llamar hoy", "📅 Call back today")) : xx("📅 Volver a llamar el ", "📅 Call back on ") + esc(la(cb + "T12:00:00", { weekday: "short", day: "numeric", month: "short" }))) + "</i>" : "");
          return '<div class="fu-c" data-k="' + esc(i.key) + '"><div class="fu-h" data-open="1" title="' + xx("Anotar llamada o mensaje", "Log a call or message") + '"><div><b>' + esc(names) + "</b><span>" + esc([i.church, i.city, i.walkin ? xx("llegó sin registro", "walk-in") : ""].filter(Boolean).join(" · ")) + '</span></div><em class="fu-s ' + st[2] + '">' + stl(i.status) + "</em></div>" +
            '<div class="fu-ct">' + phones.map(function (p, k) { var pp = ppl.filter(function (z) { return tel(z.phone) === tel(p); })[0] || ppl[k] || ppl[0] || {}; return '<a href="tel:' + esc(tel(p)) + '">📞 ' + esc(KPH(p)) + '</a><a class="fu-sms" title="' + xx("Abre Mensajes con un saludo ya escrito", "Opens Messages with a greeting already written") + '" href="sms:' + esc(tel(p)) + "?&body=" + encodeURIComponent(smsText(i, pp.first || String(pp.name || "").split(" ")[0])) + '">💬 ' + xx("Texto listo", "Ready text") + "</a>"; }).join("") + emails.map(function (m) { return '<a href="mailto:' + esc(m) + '">' + esc(m) + "</a>"; }).join("") + (phones.length || emails.length ? "" : '<span class="fu-no">' + xx("Sin teléfono ni correo", "No phone or email") + "</span>") + "</div>" +
            '<div class="fu-b">' + extra + (i.invited ? "<i>" + xx("Invitación a membresía enviada ", "Membership invitation sent ") + esc(la(i.invited, { day: "numeric", month: "short" })) + "</i>" : "") + (i.apps || []).map(function (a) { return '<i class="' + (a.paid ? "ok" : "warn") + '">' + xx("Aplicó ", "Applied ") + esc(a.app_no) + (a.paid ? xx(" · pagó", " · paid") : xx(" · falta pago", " · payment pending")) + "</i>"; }).join("") + (!(i.apps || []).length && i.cat !== "noshow" ? '<button type="button" class="fu-lnk" data-lnk="' + esc(i.key) + '">' + xx("¿Ya aplicó con otro correo?", "Applied with another email?") + "</button>" : "") + "</div>" +
            (i.cat === "paid" ? "" : '<div class="fu-own"><label>' + xx("Le toca a", "Assigned to") + '</label><select data-own="' + esc(i.key) + '"><option value="">' + xx("Sin asignar", "Unassigned") + "</option>" + FU_COUPLES.map(function (c) { return '<option value="' + c.k + '"' + (i.owner === c.k ? " selected" : "") + ">" + esc(xx(c.n, c.en)) + "</option>"; }).join("") + "</select></div>" +
              '<ul class="fu-n">' + (i.notes || []).map(function (n) {
                if (n.kind === "assign") { var ab = String(n.note || "").split(">"); return '<li class="fu-re"><time>' + esc(la(n.at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })) + "</time>🔁 " + (ab[1] ? xx("Reasignada de ", "Reassigned from ") + "<b>" + esc(cn(ab[0]) || ab[0]) + "</b>" + xx(" a ", " to ") + "<b>" + esc(cn(ab[1]) || ab[1]) + "</b>" : xx("Se quitó a ", "Removed from ") + "<b>" + esc(cn(ab[0]) || ab[0]) + "</b>") + " · " + xx("por ", "by ") + esc(n.by || "") + "</li>"; }
                return "<li><time>" + esc(la(n.at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })) + "</time><b>" + esc(n.by || "") + "</b> · " + esc(xx((FU_KIND[n.kind] || FU_KIND.note)[0], (FU_KIND[n.kind] || FU_KIND.note)[1])) + (n.status ? ' <em class="fu-s ' + (FU_ST[n.status] || FU_ST.pending)[2] + '">' + stl(n.status) + "</em>" : "") + (n.note ? "<p>" + esc(n.note) + "</p>" : "") + "</li>"; }).join("") + "</ul>" +
              '<button type="button" class="fu-add" data-add="' + esc(i.key) + '">+ ' + xx("Anotar llamada o mensaje", "Log a call or message") + "</button>" +
              '<div class="fu-f" hidden><small class="fu-lb">' + xx("¿Cómo le contactó?", "How did you reach them?") + '</small><div class="rad fu-k">' + ["call", "text", "email", "visit"].map(function (k, j) { return '<button type="button" data-v="' + k + '"' + (j ? "" : ' class="on"') + ">" + xx(FU_KIND[k][0], FU_KIND[k][1]) + "</button>"; }).join("") + "</div>" +
                '<textarea class="st-in" rows="2" placeholder="' + xx("¿Qué le dijeron? (opcional)", "What did they say? (optional)") + '"></textarea>' +
                '<label class="fu-cbk"><span>' + xx("Volver a llamar el (opcional)", "Call back on (optional)") + '</span><input type="date" class="fu-cbd" min="' + fuToday() + '"></label>' +
                '<label class="fu-ndck"><input type="checkbox" class="fu-nd"> ' + xx("Compartió una petición de oración o una necesidad", "They shared a prayer request or a need") + "</label>" +
                '<div class="fu-ndb" hidden><div class="rad fu-ndk"><button type="button" data-v="prayer" class="on">' + xx("Petición de oración", "Prayer request") + '</button><button type="button" data-v="care">' + xx("Necesidad (confidencial)", "Need (confidential)") + '</button></div><textarea class="st-in fu-ndt" rows="2" placeholder="' + xx("¿Qué compartió? Se manda a Concierge para que el equipo le dé seguimiento.", "What did they share? It goes to Concierge so the team can follow up.") + '"></textarea></div>' +
                '<small class="fu-lb">' + xx("Resultado · toque uno para guardar", "Outcome · tap one to save") + '</small><div class="fu-out">' + FU_OUT.map(function (o) { return '<button type="button" class="fu-o ' + o[0] + '" data-st="' + o[0] + '">' + xx(o[1], o[2]) + "</button>"; }).join("") + '<button type="button" class="fu-o note" data-st="">' + xx("Solo guardar el comentario", "Just save the note") + "</button></div>" +
                '<div class="fu-lat" hidden><small class="fu-lb">' + xx("¿Cuándo le volvemos a llamar?", "When should we call again?") + '</small><div class="fu-lch">' + [1, 2, 3].map(function (n) { var d = fuPlus(0, n); return '<button type="button" data-cb="' + d + '"' + (n === 1 ? ' class="on"' : "") + "><b>" + n + xx(n === 1 ? " mes" : " meses", n === 1 ? " month" : " months") + "</b><small>" + esc(la(d + "T12:00:00", { day: "numeric", month: "short" })) + "</small></button>"; }).join("") + '<button type="button" data-cb="other"><b>' + xx("Otra", "Other") + "</b><small>" + xx("fecha", "date") + '</small></button></div><button type="button" class="btn gold fu-latgo">' + xx("Guardar", "Save") + "</button></div></div>") + "</div>";
        }
        var html = '<div class="fu"><div class="fu-top"><div><h2>' + xx("Seguimiento · ", "Follow-up · ") + esc(ttl(e)) + "</h2><p>" + xx("Llamar a cada persona dentro de las 48 horas del evento.", "Call each person within 48 hours of the event.") + "</p></div>" +
          '<div class="fu-dl' + (left < 0 ? " late" : "") + '"><small>' + xx("Meta", "Goal") + "</small><b>" + esc(fdt(dl)) + "</b><span>" + (left > 0 ? xx("Faltan ", "") + hrs + xx(" horas", " hours left") : xx("Venció hace ", "Overdue by ") + hrs + xx(" horas", " hours")) + "</span></div></div>" +
          '<div class="fu-bar"><div class="pe-flt">' + [["mine", xx("Mis llamadas", "My calls"), nMine], ["all", xx("Todos los matrimonios", "All couples"), act.length], ["none", xx("Sin asignar", "Unassigned"), nUn]].filter(function (f) { return f[0] !== "mine" || mine; }).map(function (f) { return '<a href="#" data-fu="' + f[0] + '"' + (FUF === f[0] ? ' class="on"' : "") + ">" + f[1] + " <i>" + f[2] + "</i></a>"; }).join("") + "</div>" +
          (nUn ? '<button type="button" class="btn gold sm" id="fu-split">' + xx("Repartir entre los 4 matrimonios", "Split among the 4 couples") + "</button>" : "") + "</div>" +
          (FUF === "all" ? '<small class="fu-lb fu-plb">' + xx("Avance por matrimonio", "Progress by couple") + '</small><div class="fu-prog">' + FU_COUPLES.map(function (c) { var mineL = act.filter(function (i) { return i.owner === c.k; }), d = mineL.filter(function (i) { return fuStage(i) !== "pend"; }).length, t = mineL.length; if (!t) return ""; return '<div class="' + (d === t ? "ok" : "") + '"><span>' + esc(xx(c.n, c.en)) + "</span><i><em style=\"width:" + Math.round(d / t * 100) + '%"></em></i><b>' + d + xx(" de ", " of ") + t + (d === t ? " ✓" : "") + "</b></div>"; }).join("") + "</div>" : "") +
          '<div class="fu-k4" role="tablist">' + [["pend", nPend, xx("Por contactar", "To contact"), xx("Falta llamarles", "Still to call")], ["done", nDone, xx("Ya contactados", "Contacted"), nInt ? nInt + xx(nInt === 1 ? " interesado" : " interesados", " interested") : xx("Con notas de la llamada", "With call notes")], ["app", nApp, xx("Aplicaron", "Applied"), xx("Ya llenaron su aplicación", "Already applied")], ["all", inScope.length, xx("Todos", "All"), xx("Toda la lista", "The whole list")]].map(function (t) { return '<button type="button" role="tab" data-fs="' + t[0] + '" class="fu-t ' + t[0] + (FUS === t[0] ? " on" : "") + '"><b>' + t[1] + "</b><span>" + t[2] + "</span><small>" + esc(t[3]) + "</small></button>"; }).join("") + "</div>" +
          FU_CAT.map(function (c) {
            var items = L.filter(function (i) { return i.cat === c[0] && show(i); });
            if (!items.length) return "";
            return '<div class="fu-sec fu-' + c[0] + '"><h3><span>' + xx(c[1], c[2]) + " <i>" + items.length + "</i></span><small>" + xx(c[3], c[4]) + '</small></h3><div class="fu-g">' + items.map(card).join("") + "</div></div>";
          }).join("") +
          (L.length ? "" : '<p class="pe-empty">' + xx("No hay a quién darle seguimiento en este evento.", "No one to follow up with for this event.") + "</p>") +
          (L.length && !L.some(show) ? '<p class="pe-empty fu-empty">' + (FUS === "pend" ? xx("Ya se contactó a todas las familias de esta lista. Las encuentra en «Ya contactados».", "Every family in this list has been contacted. You'll find them under “Contacted”.") : xx("No hay familias en esta lista.", "No families in this list.")) + "</p>" : "") + "</div>";
        bd.innerHTML = html;
        $$("[data-fu]", bd).forEach(function (a) { a.onclick = function (ev2) { ev2.preventDefault(); FUF = a.dataset.fu; load(); }; });
        $$("[data-fs]", bd).forEach(function (a) { a.onclick = function () { FUS = a.dataset.fs; load(); }; });
        $$("[data-open]", bd).forEach(function (h) { h.onclick = function (ev2) { if (ev2.target.closest("a")) return; var b = $("[data-add]", h.closest(".fu-c")); if (b) b.click(); }; });
        $$("[data-own]", bd).forEach(function (s) {
          var prev = s.value;
          function save() { s.disabled = true; K.rpc("staff_followup_set", { p_event: e.id, p_key: s.dataset.own, p_owner: s.value || null, p_status: null, p_clear_owner: !s.value }).then(function () { K.toast(s.value ? xx("Asignado a ", "Assigned to ") + cn(s.value) : xx("Sin asignar", "Unassigned")); load(); }).catch(function (er) { s.disabled = false; s.value = prev; K.toast(K.errMsg(er), true); }); }
          s.onchange = function () {
            if (!prev) { save(); return; }
            var nv = s.value, cd = s.closest(".fu-c"), fam = $("b", cd).textContent, sub = ($(".fu-h span", cd) || {}).textContent || ""; s.value = prev;
            var ov = K.modal("<h3>" + xx("Reasignar familia", "Reassign family") + '</h3><div class="bd fu-ra">' +
              '<div class="fu-ra-f"><small>' + xx("Familia", "Family") + "</small><b>" + esc(fam) + "</b>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + "</div>" +
              '<div class="fu-ra-g"><div><small>' + xx("Responsable actual", "Current owner") + "</small><b>" + esc(cn(prev)) + '</b></div><i aria-hidden="true">→</i><div class="to"><small>' + xx("Nuevo responsable", "New owner") + "</small><b>" + (nv ? esc(cn(nv)) : xx("Sin asignar", "Unassigned")) + "</b></div></div>" +
              '<p class="fu-ra-n">' + xx("El cambio queda registrado en el historial de la familia con su nombre, la fecha y la hora.", "The change is recorded in the family history with your name, date and time.") + "</p>" +
              '<div class="ft"><button class="btn navy" data-close>' + xx("Cancelar", "Cancel") + '</button><button class="btn gold" id="fu-re">' + xx("Confirmar reasignación", "Confirm reassignment") + "</button></div></div>");
            $("#fu-re", ov).onclick = function () { ov.remove(); s.value = nv; save(); };
          };
        });
        $$("[data-add]", bd).forEach(function (b) { b.onclick = function () { var f = b.nextElementSibling; f.hidden = !f.hidden; if (!f.hidden) $("textarea", f).focus(); }; });
        $$(".fu-f", bd).forEach(function (f) {
          var kind = "call";
          $$(".fu-k button", f).forEach(function (b) { b.onclick = function () { kind = b.dataset.v; $$(".fu-k button", f).forEach(function (z) { z.classList.toggle("on", z === b); }); }; });
          var nd = $(".fu-nd", f), ndb = $(".fu-ndb", f), ndk = "prayer";
          nd.onchange = function () { ndb.hidden = !nd.checked; if (nd.checked) $(".fu-ndt", f).focus(); };
          $$(".fu-ndk button", f).forEach(function (b) { b.onclick = function () { ndk = b.dataset.v; $$(".fu-ndk button", f).forEach(function (z) { z.classList.toggle("on", z === b); }); }; });
          $$(".fu-o", f).forEach(function (bt) {
            bt.onclick = function () {
              var key = f.closest(".fu-c").dataset.k, txt = $("textarea", f).value.trim(), res = bt.dataset.st || null, cbd = $(".fu-cbd", f).value || null, ndt = $(".fu-ndt", f).value.trim();
              if (res === "later" && !bt.dataset.go) { var lt = $(".fu-lat", f); lt.hidden = false; $$(".fu-o", f).forEach(function (z) { z.classList.toggle("sel", z === bt); }); lt.scrollIntoView({ block: "nearest" }); return; }
              if (res === "will_apply" && !cbd) cbd = fuPlus(7);
              if (res === "later" && bt.dataset.cb) cbd = bt.dataset.cb;
              if (!txt && !res) { K.toast(xx("Escriba un comentario o toque un resultado.", "Write a note or tap an outcome."), true); $("textarea", f).focus(); return; }
              if (nd.checked && ndt.length < 5) { K.toast(xx("Escriba la petición o necesidad que compartió.", "Write the request or need they shared."), true); $(".fu-ndt", f).focus(); return; }
              $$(".fu-o", f).forEach(function (z) { z.disabled = true; });
              (nd.checked ? K.rpc("staff_followup_need", { p_event: e.id, p_key: key, p_kind: ndk, p_body: ndt }) : Promise.resolve())
                .then(function () { return K.rpc("staff_followup_note", { p_event: e.id, p_key: key, p_kind: kind, p_note: txt || null, p_status: res, p_callback: cbd }); })
                .then(function () { K.toast(res === "noanswer" ? xx("Anotado. Sigue en «Por contactar».", "Saved. It stays in “To contact”.") : nd.checked ? xx("Guardado y enviado a Concierge", "Saved and sent to Concierge") : xx("Guardado · pasó a «Ya contactados»", "Saved · moved to “Contacted”")); load(); })
                .catch(function (er) { $$(".fu-o", f).forEach(function (z) { z.disabled = false; }); K.toast(K.errMsg(er), true); });
            };
          });
          var lat = $(".fu-lat", f), lb = $(".fu-o.later", f);
          if (lat && lb) {
            var pick = $(".fu-lch button.on", lat).dataset.cb;
            $$(".fu-lch button", lat).forEach(function (b) { b.onclick = function () { $$(".fu-lch button", lat).forEach(function (z) { z.classList.toggle("on", z === b); }); pick = b.dataset.cb; if (pick === "other") { var dI = $(".fu-cbd", f); dI.focus(); try { dI.showPicker(); } catch (z) {} } }; });
            $(".fu-latgo", lat).onclick = function () { var cbv = pick === "other" ? $(".fu-cbd", f).value : pick; if (!cbv) { K.toast(xx("Escoja la fecha en «Volver a llamar el».", "Pick the date in “Call back on”."), true); $(".fu-cbd", f).focus(); return; } lb.dataset.go = 1; lb.dataset.cb = cbv; lb.click(); };
          }
        });
        $$("[data-lnk]", bd).forEach(function (b) { b.onclick = function () {
          var ov = K.modal("<h3>" + xx("Ligar su aplicación", "Link their application") + '</h3><div class="bd"><p style="margin:0 0 12px">' + xx("Si la familia aplicó con un correo distinto al del evento, escriba su número de aplicación (por ejemplo 2026-0021). Así cuenta como «Aplicaron».", "If the family applied with a different email than the event one, enter their application number (for example 2026-0021). Then it counts as “Applied”.") + '</p><input class="st-in" id="lk-no" placeholder="2026-0021"><p class="st-msg" id="lk-m"></p><div class="ft"><button class="btn navy" data-close>' + xx("Cancelar", "Cancel") + '</button><button class="btn gold" id="lk-go">' + xx("Ligar", "Link") + "</button></div></div>");
          $("#lk-go", ov).onclick = function () { var no = $("#lk-no", ov).value.trim(), bb = this; if (!/^\d{4}-\d{3,4}$/.test(no)) { $("#lk-m", ov).textContent = xx("Escriba el número como 2026-0021.", "Enter the number like 2026-0021."); return; } bb.disabled = true;
            K.rpc("staff_followup_link", { p_event: e.id, p_key: b.dataset.lnk, p_app_no: no }).then(function (r) { ov.remove(); K.toast(xx("Ligada: ", "Linked: ") + r.app_no + " · " + r.name); load(); }).catch(function (er) { bb.disabled = false; $("#lk-m", ov).textContent = /not_found/.test(String(er && er.message)) ? xx("No encontramos esa aplicación.", "We couldn't find that application.") : K.errMsg(er); }); };
        }; });
        var sp = $("#fu-split", bd);
        if (sp) sp.onclick = function () {
          var todo = act.filter(function (i) { return !i.owner; });
          var load0 = {}; FU_COUPLES.forEach(function (c) { load0[c.k] = act.filter(function (i) { return i.owner === c.k; }).length; });
          var plan = todo.map(function (i) { var k = FU_COUPLES.slice().sort(function (a, b) { return load0[a.k] - load0[b.k]; })[0].k; load0[k]++; return [i.key, k]; });
          if (!sp.dataset.armed) { sp.dataset.armed = 1; sp.textContent = xx("¿Repartir ", "Split ") + todo.length + xx(" entre los 4 matrimonios? Confirmar", " among the 4 couples? Confirm"); return; }
          sp.disabled = true;
          plan.reduce(function (p, r) { return p.then(function () { return K.rpc("staff_followup_set", { p_event: e.id, p_key: r[0], p_owner: r[1], p_status: null, p_clear_owner: false }); }); }, Promise.resolve())
            .then(function () { K.toast(xx("Repartido: ", "Split: ") + FU_COUPLES.map(function (c) { return c.n.split(" y ")[0] + " " + load0[c.k]; }).join(" · ")); load(); })
            .catch(function (er) { sp.disabled = false; K.toast(K.errMsg(er), true); });
        };
      }).catch(function (er) { bd.innerHTML = '<p class="st-msg">' + esc(K.errMsg(er)) + "</p>"; });
    }
    load();
  }
  // Mensaje de texto listo para mandar con el enlace del fotógrafo
  function photoSms(l, ev) {
    var first = String(l.name || "").split(" ")[0], by = (K.me && K.me().name) || "";
    return l.lang === "en"
      ? "Hi " + first + ",\n\nHere is the link to upload your photos from the event " + ev + ":\n\n" + l.url + "\n\nThank you!" + (by ? "\n" + by + " · KAI" : "")
      : "Hola " + first + ",\n\nLe comparto el enlace para subir sus fotografías del evento " + ev + ":\n\n" + l.url + "\n\n¡Gracias!" + (by ? "\n" + by + " · KAI" : "");
  }
  function copyTxt(t) { try { if (navigator.clipboard) return navigator.clipboard.writeText(t); } catch (z) {} var a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (z) {} a.remove(); return Promise.resolve(); }
  function photosTab(x) {
    var e = x.event, PH = window.KAIPHOTO, bd = $("#pe-tab");
    function ago(d) { return d ? la(d, { day: "numeric", month: "short" }) : ""; }
    var READY = null;
    // Galería: las fotos que están en Google Drive, agrupadas por quién las subió
    function gallery() {
      var box = $("#pf-gal", bd); if (!box || !PH || !PH.api()) { if (box) box.remove(); return; }
      var th = function (id, w) { return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w" + w; };
      // Tamaños según la pantalla: miniatura pequeña y foto grande a la medida del celular o la computadora
      var dpr = Math.min(window.devicePixelRatio || 1, 2), TW = Math.round((window.innerWidth < 600 ? 130 : 160) * dpr / 10) * 10, BW = Math.min(2000, Math.round(Math.max(window.innerWidth, window.innerHeight) * dpr / 100) * 100);
      var CK = "kai-gal-" + e.id, shown = "";
      try { var c0 = localStorage.getItem(CK); if (c0) { shown = c0; draw(JSON.parse(c0)); } } catch (z) {}
      window.KAI.sb.auth.getSession().then(function (s) {
        var jwt = s && s.data && s.data.session && s.data.session.access_token;
        return fetch(PH.api(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "list", event: e.id, jwt: jwt }) }).then(function (r) { return r.json(); });
      }).then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.error) || "error");
        var js = JSON.stringify({ ok: true, url: j.url, groups: j.groups });
        try { localStorage.setItem(CK, js); } catch (z) {}
        if (js !== shown && document.body.contains(box)) draw(j);
      }).catch(function (er) {
        if (shown) return;   // ya se ven las fotos guardadas
        box.innerHTML = '<div class="pf-gh"><h3>' + xx("Fotos del evento", "Event photos") + '</h3></div><p class="pf-hint">' + (/forbidden/.test(String(er && er.message)) ? xx("No tiene permiso para ver las fotos de este evento.", "You don't have permission to see this event's photos.") : xx("No se pudieron cargar las fotos. Intente de nuevo en un momento.", "The photos could not be loaded. Try again in a moment.")) + "</p>";
      });
      function draw(j) {
        var G = j.groups || [], all = [], n = 0;
        G.forEach(function (g) { g.files.forEach(function (f) { f.who = g.who; f.k = n++; all.push(f); }); });
        if (!all.length) { box.innerHTML = '<div class="pf-gh"><h3>' + xx("Fotos del evento", "Event photos") + '</h3></div><p class="pf-hint">' + xx("Todavía no hay fotos. Cuando alguien suba, aparecen aquí.", "No photos yet. When someone uploads, they show up here.") + "</p>"; return; }
        var LIM = 18;
        box.innerHTML = '<div class="pf-gh"><h3>' + xx("Fotos del evento", "Event photos") + "</h3><span>" + all.length + xx(all.length === 1 ? " foto" : " fotos", all.length === 1 ? " photo" : " photos") + " · " + G.length + xx(G.length === 1 ? " persona compartió" : " personas compartieron", G.length === 1 ? " person shared" : " people shared") + "</span>" +
          (j.url ? '<a href="' + esc(j.url) + '" target="_blank" rel="noopener">' + xx("Abrir carpeta en Drive ↗", "Open folder in Drive ↗") + "</a>" : "") + "</div>" +
          G.map(function (g, gi) {
            return '<div class="pf-gg"><h4>' + xx("Compartidas por ", "Shared by ") + "<b>" + esc(g.who || xx("el equipo", "the team")) + "</b><small>" + g.files.length + xx(g.files.length === 1 ? " foto" : " fotos", g.files.length === 1 ? " photo" : " photos") + '</small></h4><div class="pf-th">' +
              g.files.map(function (f, i) { return '<button type="button" data-k="' + f.k + '"' + (i >= LIM ? " hidden" : "") + '><img loading="lazy" decoding="async" alt="" src="' + th(f.id, TW) + '"></button>'; }).join("") + "</div>" +
              (g.files.length > LIM ? '<button type="button" class="pf-more" data-g="' + gi + '">' + xx("Ver las ", "See all ") + g.files.length + "</button>" : "") + "</div>";
          }).join("");
        $$(".pf-more", box).forEach(function (b) { b.onclick = function () { $$("button[hidden]", b.previousElementSibling).forEach(function (z) { z.hidden = false; }); b.remove(); }; });
        $$(".pf-th button", box).forEach(function (b) { b.onclick = function () { lightbox(all, +b.dataset.k); }; });
      }
      function lightbox(all, k) {
        var ov = document.createElement("div"); ov.className = "pf-lb"; document.body.appendChild(ov);
        function draw() {
          var f = all[k];
          ov.innerHTML = '<div class="pf-lb-top"><span>' + esc(f.who || xx("Equipo", "Team")) + " · " + (k + 1) + xx(" de ", " of ") + all.length + '</span><div><a href="https://drive.google.com/uc?export=download&id=' + encodeURIComponent(f.id) + '" target="_blank" rel="noopener">' + xx("Descargar", "Download") + '</a><a href="https://drive.google.com/file/d/' + encodeURIComponent(f.id) + '/view" target="_blank" rel="noopener">Drive ↗</a><button type="button" data-x="close" aria-label="' + xx("Cerrar", "Close") + '">×</button></div></div>' +
            '<button type="button" class="pf-lb-nav p" data-x="prev" aria-label="' + xx("Anterior", "Previous") + '"' + (k ? "" : " hidden") + '>‹</button><img src="' + th(f.id, TW) + '" data-big="' + th(f.id, BW) + '" alt=""><button type="button" class="pf-lb-nav n" data-x="next" aria-label="' + xx("Siguiente", "Next") + '"' + (k < all.length - 1 ? "" : " hidden") + ">›</button>";
        }
        var _draw = draw;
        draw = function () {
          _draw();
          // primero se ve la miniatura (ya cargada) y enseguida la foto grande; se adelantan la anterior y la siguiente
          var im = $("img", ov), big = new Image(); big.onload = function () { if (im.isConnected) im.src = big.src; }; big.src = im.dataset.big;
          [k - 1, k + 1].forEach(function (q) { if (all[q]) { var pre = new Image(); pre.src = th(all[q].id, BW); } });
        };
        function close() { ov.remove(); document.removeEventListener("keydown", key); }
        function key(ev) { if (ev.key === "Escape") close(); else if (ev.key === "ArrowRight" && k < all.length - 1) { k++; draw(); } else if (ev.key === "ArrowLeft" && k > 0) { k--; draw(); } }
        ov.addEventListener("click", function (ev) { var x = ev.target.closest("[data-x]"); if (x) { if (x.dataset.x === "close") close(); else if (x.dataset.x === "prev" && k > 0) { k--; draw(); } else if (x.dataset.x === "next" && k < all.length - 1) { k++; draw(); } } else if (ev.target === ov) close(); });
        // Deslizar con el dedo en el celular: izquierda = siguiente, derecha = anterior
        var tx = null, ty = null;
        ov.addEventListener("touchstart", function (ev) { if (ev.touches.length === 1) { tx = ev.touches[0].clientX; ty = ev.touches[0].clientY; } }, { passive: true });
        ov.addEventListener("touchend", function (ev) {
          if (tx == null) return; var t = ev.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; tx = null;
          if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
          if (dx < 0 && k < all.length - 1) { k++; draw(); } else if (dx > 0 && k > 0) { k--; draw(); }
        });
        document.addEventListener("keydown", key); draw();
      }
    }
    function load() {
      K.rpc("staff_photo_links", { p_event: e.id }).then(function (r) {
        var L = r.links || [], S = r.staff || [];
        var tot = L.reduce(function (a, l) { return a + (+l.photos || 0); }, 0) + S.reduce(function (a, s) { return a + (+s.photos || 0); }, 0);
        bd.innerHTML = '<div class="pf">' +
          '<div class="pf-head"><h2>' + xx("Subir fotos · ", "Upload photos · ") + esc(ttl(e)) + "</h2>" +
            '<p class="pf-where">' + xx("Se guardan en su Google Drive: ", "Saved to Google Drive: ") + "<b>KAI / Event Pics / " + esc(r.folder || "") + "</b>" + (tot ? " · " + tot + xx(" fotos hasta ahora", " photos so far") : "") + "</p></div>" +
          '<div class="pf-g">' +
            '<div class="pf-card"><h4>' + xx("Subir mis fotos", "Upload my photos") + '</h4><label class="pf-drop" id="pf-drop"><input type="file" id="pf-in" accept="image/*,.heic,.heif" multiple hidden><b>' + xx("Seleccionar fotografías", "Select photographs") + "</b><span>" + xx("Hasta ", "Up to ") + PH_MAX + xx(" a la vez", " at a time") + '</span></label><div class="pf-bar" id="pf-bar" hidden><i></i></div><p class="pf-st" id="pf-st"></p>' + photoRules() + "</div>" +
            '<div class="pf-card"><h4>' + xx("Invitar a un fotógrafo", "Invite a photographer") + '</h4><p class="pf-hint">' + xx("Le llega un correo con un enlace solo para subir fotos de este evento (no necesita cuenta ni ve el panel). Después podrá copiar el enlace para mandárselo también por mensaje de texto.", "They get an email with a link only to upload photos for this event (no account needed, no access to the panel). You can then copy the link to also send it by text message.") + "</p>" +
              '<div class="pf-row"><input class="st-in" id="pf-n" placeholder="' + xx("Nombre", "Name") + '"><input class="st-in" id="pf-e" type="email" placeholder="' + xx("Correo (Gmail, Yahoo, iCloud…)", "Email (Gmail, Yahoo, iCloud…)") + '"></div>' +
              '<div class="pf-row2"><div class="rad" id="pf-l"><button type="button" data-v="es" class="on">Español</button><button type="button" data-v="en">English</button></div><button class="btn gold sm" id="pf-go">' + xx("Enviar enlace", "Send link") + '</button></div><p class="st-msg" id="pf-m"></p><div id="pf-ready"><p class="pf-tip">' + xx("Al tocar <b>Enviar enlace</b>, aquí mismo aparecerá el mensaje ya escrito para <b>copiarlo</b> o <b>abrirlo en Mensajes</b> y mandárselo también por texto.", "When you tap <b>Send link</b>, the message will appear right here, ready to <b>copy</b> or <b>open in Messages</b> to also send it by text.") + '</p></div>' +
              '<h4 class="pf-h2">' + xx("Quién ha compartido", "Who has shared") + "</h4>" +
              (L.length || S.length ? '<ul class="pf-list">' +
                L.map(function (l) {
                  var st = l.revoked ? xx("Desactivado", "Turned off") : l.expired ? xx("Venció", "Expired") : "";
                  return '<li class="' + (st ? "off" : "") + '"><div><b>' + esc(l.name) + "</b><span>" + esc(l.email) + " · " + xx("invitado por ", "invited by ") + esc(l.invited_by || "") + " · " + esc(ago(l.created_at)) + "</span></div><em>" + (+l.photos || 0) + ((+l.photos === 1) ? xx(" foto", " photo") : xx(" fotos", " photos")) + "</em>" +
                    (st ? "<small>" + st + "</small>" : '<span class="pf-a"><button type="button" data-cp="' + esc(l.id) + '">' + xx("Copiar enlace", "Copy link") + '</button><a href="sms:?&body=' + encodeURIComponent(photoSms(l, ttl(e))) + '">' + xx("Enviar por texto", "Send by text") + '</a><button type="button" data-re="' + l.id + '" data-n="' + esc(l.name) + '" data-e="' + esc(l.email) + '">' + xx("Reenviar correo", "Resend email") + '</button><button type="button" data-off="' + l.id + '">' + xx("Desactivar", "Turn off") + "</button></span>") + "</li>";
                }).join("") +
                S.map(function (s) { return "<li><div><b>" + esc(s.name) + "</b><span>" + xx("Equipo · desde el panel", "Team · from the panel") + "</span></div><em>" + (+s.photos || 0) + ((+s.photos === 1) ? xx(" foto", " photo") : xx(" fotos", " photos")) + "</em></li>"; }).join("") + "</ul>"
                : '<p class="pf-hint">' + xx("Todavía nadie ha subido fotos.", "No one has uploaded photos yet.") + "</p>") +
            "</div></div>" +
          '<div class="pf-gal" id="pf-gal"><p class="pf-hint">' + xx("Cargando las fotos del evento…", "Loading the event photos…") + "</p></div></div>";
        gallery();
        var LG = "es";
        $$("#pf-l button", bd).forEach(function (b) { b.onclick = function () { LG = b.dataset.v; $$("#pf-l button", bd).forEach(function (z) { z.classList.toggle("on", z === b); }); }; });
        function invite(n, em, lg, btn) {
          var m = $("#pf-m", bd); if (btn) btn.disabled = true;
          return K.rpc("staff_photo_invite", { p_event: e.id, p_name: n, p_email: em, p_lang: lg }).then(function (l) { if (window.KAIEV_KICK) KAIEV_KICK(); K.toast(xx("Correo enviado a ", "Email sent to ") + em); READY = l; load(); })
            .catch(function (er) { if (btn) btn.disabled = false; var t = String(er && er.message || er); m.textContent = /bad_email/.test(t) ? xx("Revise el correo.", "Check the email.") : /name_required/.test(t) ? xx("Escriba el nombre.", "Enter the name.") : K.errMsg(er); });
        }
        $("#pf-go", bd).onclick = function () {
          var n = $("#pf-n", bd).value.trim(), em = $("#pf-e", bd).value.trim(), m = $("#pf-m", bd);
          if (!n) { m.textContent = xx("Escriba el nombre del fotógrafo.", "Enter the photographer's name."); return; }
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.textContent = xx("Escriba un correo válido.", "Enter a valid email."); return; }
          invite(n, em, LG, this);
        };
        $$("[data-re]", bd).forEach(function (b) { b.onclick = function () { b.disabled = true; invite(b.dataset.n, b.dataset.e, "es"); }; });
        $$("[data-cp]", bd).forEach(function (b) { b.onclick = function () { var l = L.filter(function (z) { return z.id === b.dataset.cp; })[0]; if (!l) return; copyTxt(photoSms(l, ttl(e))).then(function () { K.toast(xx("Mensaje con el enlace copiado. Péguelo en su texto o WhatsApp.", "Message with the link copied. Paste it in your text or WhatsApp.")); }); }; });
        if (READY && READY.url) {
          var msg = photoSms(READY, READY.ev || ttl(e));
          $("#pf-ready", bd).innerHTML = '<div class="pf-ready"><b>✓ ' + xx("Correo enviado a ", "Email sent to ") + esc(READY.email) + "</b><p>" + xx("Mándele también el enlace por <b>mensaje de texto</b>: casi todos contestan más rápido un texto que un correo, y a veces el correo cae en spam.", "Also send the link by <b>text message</b>: most people answer a text faster than an email, and email sometimes lands in spam.") + "</p>" +
            '<textarea class="st-in" readonly rows="8">' + esc(msg) + '</textarea><div class="pf-rb"><button type="button" class="btn navy sm" id="pf-cpy">' + xx("Copiar mensaje", "Copy message") + '</button><a class="btn ol sm" href="sms:?&body=' + encodeURIComponent(msg) + '">' + xx("Abrir en Mensajes", "Open in Messages") + "</a></div></div>";
          $("#pf-cpy", bd).onclick = function () { var bt = this; copyTxt(msg).then(function () { bt.textContent = xx("✓ Copiado", "✓ Copied"); }); };
          READY = null;
        }
        $$("[data-off]", bd).forEach(function (b) { b.onclick = function () {
          if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = xx("¿Seguro?", "Sure?"); return; }
          b.disabled = true; K.rpc("staff_photo_revoke", { p_id: b.dataset.off }).then(load).catch(function (er) { K.toast(K.errMsg(er), true); });
        }; });
        $("#pf-in", bd).onchange = function () {
          var files = Array.prototype.slice.call(this.files || []), inp = this, stE = $("#pf-st", bd), bar = $("#pf-bar", bd), drop = $("#pf-drop", bd), cut = 0;
          if (!files.length || !PH) return;
          if (files.length > PH_MAX) { cut = files.length - PH_MAX; files = files.slice(0, PH_MAX); }
          drop.classList.add("off"); bar.hidden = false; var done = 0;
          stE.textContent = xx("Subiendo 0 de ", "Uploading 0 of ") + files.length + "…";
          window.KAI.sb.auth.getSession().then(function (s) {
            var jwt = s && s.data && s.data.session && s.data.session.access_token;
            return PH.upload({ jwt: jwt, event: e.id }, files, function (k, st) { if (st !== "up") { done++; bar.firstChild.style.width = Math.round(100 * done / files.length) + "%"; stE.textContent = xx("Subiendo ", "Uploading ") + done + xx(" de ", " of ") + files.length + "…"; } });
          }).then(function (r) {
            inp.value = ""; drop.classList.remove("off");
            if (r.err) { stE.innerHTML = '<span class="bad">' + esc(PH.errText(r.last)) + "</span>" + (r.ok ? " " + r.ok + xx(" sí se subieron.", " were uploaded.") : ""); return; }
            K.toast((r.ok === 1 ? xx("Se subió 1 foto", "1 photo uploaded") : xx("Se subieron ", "Uploaded ") + r.ok + xx(" fotos", " photos")) + (cut ? xx(" · faltan ", " · ") + cut + xx(" (súbalas en otra tanda)", " left (upload them in another round)") : "")); load();
          });
        };
      }).catch(function (er) { bd.innerHTML = '<p class="st-msg">' + esc(K.errMsg(er)) + "</p>"; });
    }
    load();
  }
  function brief(x) {
    var RL = "es", RES = null;
    var xx = function (a, b) { return RL === "en" ? b : a; };
    var ttl = function (e2) { return RL === "en" ? (e2.title_en || e2.title || "") : (e2.title || e2.title_en || ""); };
    var e = x.event, nowS = new Date();
    var wrap = document.createElement("div"); wrap.className = "xr-wrap"; wrap.innerHTML = '<div class="xr-bar"><span>' + xx("Preparando el reporte…", "Preparing the report…") + "</span></div>";
    document.body.appendChild(wrap); document.documentElement.classList.add("xr-open");
    function close() { wrap.remove(); document.documentElement.classList.remove("xr-open"); }
    var closeD = new Date(new Date(e.starts_at).getTime() + 7 * 864e5);
    Promise.all([K.rpc("ev_report", { p_id: e.id }), K.rpc("ev_staff_regs", { p_id: e.id }), K.rpc("ev_eval_results", { p_id: e.id }).catch(function () { return null; }),
      K.rpc("ev_staff_invited", { p_event: e.id }).catch(function () { return null; }), xrApps(e, closeD).catch(function () { return null; }),
      K.rpc("staff_volunteers", { p_event: e.id }).catch(function () { return []; })]).then(function (res) { RES = res; draw(); }).catch(fail);
    function draw() {
      var res = RES;
      var r = res[0] || {}, G = res[1] || [], ev = res[2] || {}, att = ev.att || {}, INV = res[3], AP = res[4];
      var nf = function (n) { return (+n || 0).toLocaleString(xx("es-US", "en-US")); };
      var usd = function (n) { return "$" + (+n || 0).toLocaleString("en-US"); };
      var pc = function (a, b) { return b ? Math.round(100 * a / b) + "%" : "—"; };
      var mailed = 0, inMem = 0, inGue = 0, groups = 0;
      G.forEach(function (g) { if (!g.walkin) groups++; (g.people || []).filter(function (p) { return p.status === "active"; }).forEach(function (p) { if (p.mailed) mailed++; if (p.in && !g.walkin) { if (p.member || p.board) inMem++; else inGue++; } }); });
      var exp = (+r.registered || 0) - (+r.cancelled || 0), rate = exp ? Math.round(100 * (+r.arrived || 0) / exp) : null;
      var cities = (function () { var m = {}, o = []; (r.cities || []).forEach(function (c) { var nm = String(c.city || "").split(",")[0].trim().toLowerCase().replace(/\s+/g, " ").replace(/(^|\s)\S/g, function (t) { return t.toUpperCase(); }); if (!nm) return; if (!m[nm]) { m[nm] = { city: nm, n: 0 }; o.push(m[nm]); } m[nm].n += +c.n || 0; }); return o.sort(function (a, b) { return b.n - a.n; }); })(), ch = {}; G.forEach(function (g) { if (g.church && !g.walkin) ch[g.church.toLowerCase().trim()] = 1; });
      var nCh = Object.keys(ch).length, staff = {}; (x.staff || []).forEach(function (s2) { staff[s2.name] = 1; });
      var nStaff = Object.keys(staff).length, nInv = INV ? Object.keys(INV).length : 0;
      var VOLS = (RES[5] || []).filter(function (v) { return v.status === "confirmed"; }), nVol = VOLS.length, nVolIn = VOLS.filter(function (v) { return v.arrived; }).length;
      var evSent = (+ev.sent || 0) + (+att.sent || 0), evIn = (+ev.n || 0) + (+att.n || 0), closed = ev.closed || nowS > closeD;
      var fd = function (d, o) { try { return new Date(d).toLocaleDateString(xx("es-US", "en-US"), Object.assign({ timeZone: TZ }, o || { weekday: "long", month: "long", day: "numeric", year: "numeric" })); } catch (z) { return ""; } };
      var short = function (d) { return fd(d, { month: "long", day: "numeric" }); };
      var topC = cities.slice(0, 6), cMax = Math.max.apply(null, topC.map(function (c) { return c.n; }).concat([1]));
      var city = e.address ? String(e.address).split(",").slice(-2, -1).join("").trim() : "";
      var ring = function (pct) { var R = 52, C = 2 * Math.PI * R, v = Math.max(0, Math.min(100, pct || 0)); return '<svg viewBox="0 0 132 132" class="xr-ring"><circle cx="66" cy="66" r="' + R + '" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle cx="66" cy="66" r="' + R + '" fill="none" stroke="url(#xrg)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (C * v / 100).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 66 66)"/><defs><linearGradient id="xrg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3D98B"/><stop offset="1" stop-color="#C99A3B"/></linearGradient></defs></svg>'; };
      var donut = function (parts) { var R = 40, C = 2 * Math.PI * R, tot = parts.reduce(function (s, p) { return s + p[0]; }, 0) || 1, off = 0; return '<svg viewBox="0 0 100 100" class="xr-dn"><circle cx="50" cy="50" r="' + R + '" fill="none" stroke="#eef1f6" stroke-width="13"/>' + parts.map(function (p) { var L = C * p[0] / tot, s = '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="' + p[1] + '" stroke-width="13" stroke-dasharray="' + L.toFixed(2) + " " + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 50 50)"/>'; off += L; return p[0] ? s : ""; }).join("") + "</svg>"; };
      var kpi = function (l, v, s3) { return '<div class="xr-k"><small>' + l + "</small><b>" + v + "</b><span>" + s3 + "</span></div>"; };
      var li = function (c, l, v, s3) { return '<li><i style="background:' + c + '"></i><span>' + l + "</span><b>" + v + "</b>" + (s3 != null ? "<em>" + s3 + "</em>" : "") + "</li>"; };
      var st = function (l, v, s3) { return "<li><span>" + l + "</span><b>" + v + "</b>" + (s3 ? "<em>" + s3 + "</em>" : "") + "</li>"; };
      var ok = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#0b1f4b"/><path d="M4.6 8.3l2.2 2.1 4.6-4.8" fill="none" stroke="#E3BF63" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      // Crecimiento de membresía
      var mem = "";
      if (AP) {
        var fun = [[xx("Asistentes", "Attendees"), +r.total_on_site || 0], [xx("Invitados no miembros", "Non-member guests"), inGue], [xx("Invitaciones a membresía", "Membership invitations"), nInv], [xx("Aplicaciones", "Applications"), AP.n], [xx("Pagaron su membresía", "Paid membership"), AP.paid]].filter(function (f, i) { return i !== 2 || INV; });
        var fMax = Math.max.apply(null, fun.map(function (f) { return f[1]; }).concat([1]));
        mem = '<section class="xr-mem"><div class="xr-mh"><small>' + xx("Crecimiento de membresía", "Membership growth") + "</small>" +
          '<div class="xr-big"><b>' + nf(AP.n) + "</b><div><strong>" + (AP.n === 1 ? xx("aplicación de membresía", "membership application") : xx("aplicaciones de membresía", "membership applications")) + "</strong><span>" +
          [AP.couples ? nf(AP.couples) + (AP.couples === 1 ? xx(" matrimonio pastoral", " pastoral couple") : xx(" matrimonios pastorales", " pastoral couples")) : "", AP.same === AP.n ? xx("llenadas el día del evento", "submitted the day of the event") : nf(AP.same) + xx(" el día del evento", " on the day of the event")].filter(Boolean).join(" · ") + "</span></div></div>" +
          '<div class="xr-paid"><div><b>' + nf(AP.paid) + "</b><span>" + xx("de ", "of ") + nf(AP.n) + xx(" ya pagaron", " already paid") + "</span></div><div><b>" + usd(AP.amt) + "</b><span>" + (AP.due ? xx("recibido de ", "received of ") + usd(AP.due) : xx("recibido", "received")) + "</span></div><div><b>" + nf(Math.max(0, AP.n - AP.paid)) + "</b><span>" + xx("pago pendiente", "payment pending") + "</span></div></div></div>" +
          '<div class="xr-fun"><small>' + xx("Del evento a la membresía", "From event to membership") + '<em class="xr-fh">' + xx("% vs. paso anterior", "% vs. previous step") + "</em></small>" + fun.map(function (f, i) { return '<div class="xr-fr' + (i >= fun.length - 2 ? " hi" : "") + '"><span>' + f[0] + '</span><i><b style="width:' + Math.max(3, 100 * f[1] / fMax) + '%"></b></i><em>' + nf(f[1]) + "</em><u>" + (i ? pc(f[1], fun[i - 1][1]) : "") + "</u></div>"; }).join("") +
          '<ul class="xr-ntf">' + "<li>" + ok + xx("Confirmación de aplicación enviada", "Application confirmation sent") + " <b>" + nf(AP.n) + "/" + nf(AP.n) + "</b></li><li>" + ok + xx("Bienvenida y acceso a la app enviados", "Welcome and app access sent") + " <b>" + nf(AP.paid) + "/" + nf(AP.paid) + "</b></li></ul></div></section>";
      }
      var hl = [];
      if (rate != null) hl.push("<b>" + rate + "%</b> " + xx("de los registrados asistió", "of registrants attended") + ((+r.cancelled || 0) === 0 ? xx(", sin cancelaciones.", ", with no cancellations.") : "."));
      if (AP && AP.n) hl.push("<b>" + nf(AP.n) + "</b> " + xx("aplicaciones de membresía nuevas", "new membership applications") + (AP.paid ? xx("; ", "; ") + nf(AP.paid) + xx(" ya pagaron.", " already paid.") : "."));
      if (inGue) hl.push("<b>" + nf(inGue) + "</b> " + xx("invitados no miembros asistieron: la mayor oportunidad de crecimiento.", "non-member guests attended — the largest growth opportunity."));
      if (nCh) hl.push("<b>" + nf(nCh) + "</b> " + xx("iglesias de ", "churches from ") + nf(cities.length) + xx(" ciudades", " cities") + (topC[0] ? xx("; la mayor presencia fue de ", "; strongest turnout from ") + esc(topC[0].city) + "." : "."));
      var nx = [];
      if (AP && AP.n > AP.paid) nx.push(AP.n - AP.paid === 1 ? xx("Acompañar al aplicante con pago pendiente.", "Follow up with the applicant whose payment is pending.") : xx("Acompañar a los ", "Follow up with the ") + nf(AP.n - AP.paid) + xx(" aplicantes con pago pendiente.", " applicants whose payment is pending."));
      if (AP && AP.n) nx.push(xx("Programar las conversaciones de bienvenida con los nuevos aplicantes.", "Schedule welcome conversations with the new applicants."));
      if (inGue) nx.push(xx("Seguimiento personal a los invitados que aún no aplican.", "Personal follow-up with guests who have not applied yet."));
      if (+r.no_show) nx.push(xx("Mensaje a los ", "Reach out to the ") + nf(r.no_show) + xx(" registrados que no llegaron.", " registrants who did not attend."));
      nx = nx.slice(0, 4);
      var html =
        '<div class="xr-bar"><button type="button" class="xr-b ghost" data-x="close">' + xx("← Volver", "← Back") + '</button><span>' + xx("Vista para imprimir · tamaño carta", "Print view · letter size") + '</span><div class="xr-r"><button type="button" class="xr-lng" data-x="lang"><i>' + (RL === "en" ? "ES" : "EN") + "</i>" + (RL === "en" ? "Ver en español" : "View in English") + '</button><button type="button" class="xr-b" data-x="print">' + xx("Imprimir o guardar PDF", "Print or save as PDF") + "</button></div></div>" +
        '<article class="xr">' +
        '<section class="xr-hero"><div class="xr-ht"><div class="xr-top"><img src="images/logo-white.png" alt="Kingdom Alliance International"><span>' + xx("Reporte del evento", "Event report") + "</span></div>" +
          "<h1>" + esc(ttl(e)) + '</h1><div class="xr-chips"><span>' + esc(fd(e.starts_at)) + "</span>" + (e.venue ? "<span>" + esc(e.venue) + (city ? " · " + esc(city) : "") + "</span>" : "") + "</div></div>" +
          '<div class="xr-rate">' + ring(rate) + '<div><b>' + (rate == null ? "—" : rate + "<sup>%</sup>") + "</b><small>" + xx("asistencia", "attendance") + "</small></div></div></section>" +
        '<section class="xr-kpis">' +
          kpi(xx("Registrados", "Registered"), nf(r.registered), nf(groups) + xx(" registros", " registrations")) +
          kpi(xx("Asistentes", "Attendees"), nf(r.total_on_site), nf(r.arrived) + xx(" con registro · ", " registered · ") + nf(r.walkin) + xx(" sin registro", " walk-ins")) +
          kpi(xx("Invitados", "Guests"), nf(inGue), (+r.total_on_site ? pc(inGue, +r.total_on_site) + xx(" de los asistentes", " of attendees") : xx("no miembros presentes", "non-members present"))) +
          kpi(xx("Iglesias", "Churches"), nf(nCh), nf(cities.length) + xx(" ciudades", " cities")) +
        "</section>" + mem +
        '<section class="xr-g3">' +
          '<div class="xr-c"><h2>' + xx("Asistencia", "Attendance") + '</h2><div class="xr-dw">' + donut([[+r.arrived || 0, "#0b1f4b"], [+r.no_show || 0, "#d8b45c"], [+r.cancelled || 0, "#c3cad6"]]) + "<div><b>" + nf(r.arrived) + "</b><span>" + xx("de ", "of ") + nf(r.registered) + "</span></div></div>" +
            '<ul class="xr-lg">' + li("#0b1f4b", xx("Llegaron", "Attended"), nf(r.arrived), pc(r.arrived, r.registered)) + li("#d8b45c", xx("No llegaron", "No-shows"), nf(r.no_show), pc(r.no_show, r.registered)) + li("#c3cad6", xx("Cancelaron", "Cancelled"), nf(r.cancelled), pc(r.cancelled, r.registered)) + li("transparent", xx("Sin registro", "Walk-ins"), "+" + nf(r.walkin), "") + "</ul></div>" +
          '<div class="xr-c"><h2>' + xx("Alcance", "Reach") + "</h2>" + (topC.length ? topC.map(function (c) { return '<div class="xr-hb"><span>' + esc(c.city) + '</span><i><b style="width:' + (100 * c.n / cMax) + '%"></b></i><em>' + nf(c.n) + "</em></div>"; }).join("") + (cities.length > 6 ? '<p class="xr-m">+' + (cities.length - 6) + xx(" ciudades más", " more cities") + "</p>" : "") : '<p class="xr-m">—</p>') + "</div>" +
          '<div class="xr-c"><h2>' + xx("Equipo y comunicación", "Team & outreach") + '</h2><ul class="xr-st">' +
            st(xx("Equipo de servicio", "Service team"), nf(nStaff)) +
            (nVol ? st(xx("Voluntarios", "Volunteers"), nf(nVol), nVolIn && nVolIn !== nVol ? nf(nVolIn) + xx(" llegaron", " arrived") : "") : "") +
            st(xx("Confirmaciones con boleto", "Ticket confirmations"), nf(mailed)) +
            (INV ? st(xx("Invitaciones a membresía", "Membership invitations"), nf(nInv)) : "") +
            st(xx("Evaluaciones enviadas", "Evaluations sent"), nf(evSent)) +
            st(xx("Evaluaciones recibidas", "Evaluations received"), nf(evIn), closed && evSent ? pc(evIn, evSent) : "") + "</ul></div>" +
        "</section>" +
        '<section class="xr-g2">' +
          '<div class="xr-c"><h2>' + xx("Puntos clave", "Highlights") + '</h2><ul class="xr-hl">' + hl.map(function (h) { return "<li>" + h + "</li>"; }).join("") + "</ul></div>" +
          '<div class="xr-c"><h2>' + xx("Próximos pasos", "Next steps") + '</h2><ol class="xr-nx">' + nx.map(function (n) { return "<li>" + n + "</li>"; }).join("") + "</ol>" +
            '<p class="xr-note"><b>' + (closed ? xx("Evaluación cerrada.", "Feedback closed.") : xx("Evaluación abierta hasta el ", "Feedback open through ") + esc(short(closeD)) + ".") + "</b> " + xx("El análisis se entregará en un reporte aparte.", "The analysis will follow in a separate report.") + "</p></div>" +
        "</section>" +
        '<div class="xr-f"><span>Kingdom Alliance International</span><span>' + xx("Preparado el ", "Prepared ") + esc(fd(nowS, { month: "long", day: "numeric", year: "numeric" })) + "</span><span>" + xx("Uso interno", "Internal use") + "</span></div></article>";
      wrap.innerHTML = html;
      wrap.querySelector('[data-x="close"]').onclick = close;
      wrap.querySelector('[data-x="lang"]').onclick = function () { RL = RL === "en" ? "es" : "en"; draw(); };
      wrap.querySelector('[data-x="print"]').onclick = function () { var t0 = document.title; document.title = xx("Reporte · ", "Report · ") + ttl(e); window.print(); setTimeout(function () { document.title = t0; }, 500); };
      wrap.scrollTop = 0;
    }
    function fail(er) { wrap.innerHTML = '<div class="xr-bar"><button type="button" class="xr-b ghost" data-x="close">← ' + xx("Volver", "Back") + "</button><span>" + esc(K.errMsg(er)) + "</span></div>"; wrap.querySelector('[data-x="close"]').onclick = close; }
  }
  function bars(rows, max) { max = max || Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1])); return rows.map(function (r) { return '<div class="hb"><span>' + esc(r[0]) + '</span><i style="width:' + Math.max(2, 100 * r[1] / max) + '%"></i><em>' + esc(r[2] != null ? r[2] : r[1]) + "</em></div>"; }).join(""); }
  function report(x) {
    K.rpc("ev_report", { p_id: x.event.id }).then(function (r) {
      var exp = r.registered - r.cancelled, m = r.money || {};
      var k = xx("<div class=\"att\"><div class=\"nv\"><small>Asistencia</small><b>", "<div class=\"att\"><div class=\"nv\"><small>Attendance</small><b>") + (r.pct == null ? "—" : r.pct + "%") + xx("</b><span>llegaron de los que no cancelaron</span></div><div><small>Registrados</small><b>", "</b><span>arrived of those who didn't cancel</span></div><div><small>Registered</small><b>") + r.registered + xx("</b><span>personas</span></div><div><small>Cancelaciones</small><b>", "</b><span>people</span></div><div><small>Cancellations</small><b>") + r.cancelled + xx("</b><span>avisaron que no irían</span></div>", "</b><span>said they wouldn't come</span></div>") +
        xx("<div><small>Llegaron</small><b>", "<div><small>Arrived</small><b>") + r.arrived + xx("</b><span>de ", "</b><span>of ") + exp + xx(" esperados</span></div><div><small>No llegaron</small><b>", " expected</span></div><div><small>No-shows</small><b>") + r.no_show + xx("</b><span>sin avisar</span></div><div><small>Sin registro</small><b>", "</b><span>without notice</span></div><div><small>Walk-ins</small><b>") + r.walkin + xx("</b><span>llegaron sin forma</span></div></div>", "</b><span>arrived without the form</span></div></div>");
      var tot = Math.max(r.registered, 1), seg = '<div class="seg"><i style="width:' + 100 * r.arrived / tot + '%;background:#1a7f4b">' + (r.arrived ? xx("Llegaron ", "Arrived ") + r.arrived : "") + '</i><i style="width:' + 100 * r.no_show / tot + '%;background:#c9583c">' + (r.no_show || "") + '</i><i style="width:' + 100 * r.cancelled / tot + '%;background:#9aa6bd">' + (r.cancelled || "") + xx("</i></div><div class=\"scale\"><span>Llegaron</span><span>No llegaron · Cancelaron</span></div>", "</i></div><div class=\"scale\"><span>Arrived</span><span>No-shows · Cancelled</span></div>");
      var paidEv = (+x.event.price_adult || 0) > 0 || (+x.event.price_child || 0) > 0;
      var cities = (r.cities || []).slice(0, 5).map(function (c) { return [c.city, c.n]; }), rest = (r.cities || []).slice(5).reduce(function (a, c) { return a + c.n; }, 0);
      if (rest) cities.push([xx("Otras (", "Other (") + ((r.cities || []).length - 5) + ")", rest]);
      var fol = [];
      if (r.guests) fol.push("<b>" + r.guests + xx(" invitado(s)</b> que no son miembros llegaron → enviarles información de membresía", " guest(s)</b> who aren't members came → send them membership information"));
      if (r.no_show) fol.push("<b>" + r.no_show + xx(" registrado(s)</b> no llegaron sin avisar → mensaje de “te extrañamos”", " registered</b> didn't come without notice → “we missed you” message"));
      if (r.walkin) fol.push("<b>" + r.walkin + xx(" persona(s)</b> llegaron sin registro → pedir sus datos para la próxima", " person(s)</b> came without registering → ask for their details for next time"));
      if (m.pending) fol.push("<b>" + money(m.pending) + xx("</b> en pagos pendientes → revisar con Tesorería", "</b> in pending payments → review with Treasury"));
      var ser = r.series && r.series.length > 1 ? xx("<div class=\"bx\"><small>Serie · ", "<div class=\"bx\"><small>Series · ") + esc(x.event.series) + "</small>" + bars(r.series.map(function (s) { var e2 = s.registered - s.cancelled, p = e2 > 0 ? Math.round(100 * s.arrived / e2) : 0; return [s.title.replace(/^.*·\s*/, ""), p, p + "%"]; }), 100) +
        xx("<p class=\"st-muted\" style=\"margin:10px 0 0\">Total: ", "<p class=\"st-muted\" style=\"margin:10px 0 0\">Total: ") + r.series.reduce(function (a, s) { return a + s.arrived; }, 0) + xx(" de ", " of ") + r.series.reduce(function (a, s) { return a + s.registered - s.cancelled; }, 0) + xx(" esperados llegaron</p></div>", " expected arrived</p></div>") : "";
      tabPut(k + xx("<div class=\"rep\"><div class=\"bx\"><small>Asistencia total en el lugar</small><b class=\"big\">", "<div class=\"rep\"><div class=\"bx\"><small>Total attendance at the venue</small><b class=\"big\">") + r.total_on_site + xx(' personas</b><span class="st-muted">', ' people</b><span class="st-muted">') + r.arrived + xx(" registrados + ", " registered + ") + r.walkin + xx(" sin registro · ", " walk-ins · ") + r.adults_on_site + xx(" adultos · ", " adults · ") + r.minors_on_site + xx(" menores</span>", " minors</span>") + seg + "</div>" +
        xx("<div class=\"bx\"><small>Quiénes vinieron</small>", "<div class=\"bx\"><small>Who came</small>") + bars([[xx("Miembros KAI y Board", "KAI members and Board"), r.members], [xx("Invitados", "Guests"), r.guests], [xx("Sin registro", "Walk-in"), r.walkin]]) + "</div>" +
        (paidEv ? xx("<div class=\"bx\"><small>Pagos</small>", "<div class=\"bx\"><small>Payments</small>") + bars([["Zelle", +m.zelle, money(m.zelle)], [xx("Tarjeta", "Card"), +m.card, money(m.card)], [xx("En la puerta", "At the door"), +m.door, money(m.door)], [xx("Pendiente", "Pending"), +m.pending, money(m.pending)]]) + xx("<p class=\"st-muted\" style=\"margin:8px 0 0\">Board: ", "<p class=\"st-muted\" style=\"margin:8px 0 0\">Board: ") + m.board + xx(" sin costo · Cortesías: ", " at no cost · Courtesies: ") + m.courtesy + "</p></div>" : xx("<div class=\"bx\"><small>Costo</small><p style=\"margin:8px 0 0\">Evento gratis.</p></div>", "<div class=\"bx\"><small>Cost</small><p style=\"margin:8px 0 0\">Free event.</p></div>")) + "</div>" +
        xx("<div class=\"rep two\"><div class=\"bx\"><small>De dónde vinieron</small>", "<div class=\"rep two\"><div class=\"bx\"><small>Where they came from</small>") + (cities.length ? bars(cities) : xx("<p class=\"st-muted\">Sin datos todavía.</p>", "<p class=\"st-muted\">No data yet.</p>")) + "</div>" + (ser || xx("<div class=\"bx\"><small>Seguimiento</small>", "<div class=\"bx\"><small>Follow-up</small>") + (fol.length ? "<ul>" + fol.map(function (f) { return "<li>" + f + "</li>"; }).join("") + "</ul>" : xx("<p class=\"st-muted\">Nada pendiente.</p>", "<p class=\"st-muted\">Nothing pending.</p>")) + "</div>") + "</div>" +
        (ser ? xx("<div class=\"rep two\"><div class=\"bx\"><small>Seguimiento</small>", "<div class=\"rep two\"><div class=\"bx\"><small>Follow-up</small>") + (fol.length ? "<ul>" + fol.map(function (f) { return "<li>" + f + "</li>"; }).join("") + "</ul>" : xx("<p class=\"st-muted\">Nada pendiente.</p>", "<p class=\"st-muted\">Nothing pending.</p>")) + "</div>" + ((r.courtesy_by || []).length ? xx("<div class=\"bx\"><small>Cortesías por miembro del Board</small>", "<div class=\"bx\"><small>Courtesies per Board member</small>") + bars(r.courtesy_by.map(function (c) { return [c.name, c.n]; })) + "</div>" : "") + "</div>" : ""));
    }).catch(function (e) { tabPut('<p class="st-msg">' + esc(K.errMsg(e)) + "</p>"); });
  }

  var EQ = [["overall", LZ("El evento en general", "The event overall")], ["atmos", LZ("Atmósfera", "Atmosphere")], ["org", LZ("Organización", "Organization")], ["time", LZ("Manejo del tiempo", "Time management")], ["venue", LZ("Lugar", "Venue")], ["food", LZ("Comida", "Food")], ["program", LZ("Programa", "Program")], ["checkin", LZ("Registro y check-in", "Registration and check-in")], ["comms", LZ("Comunicación previa", "Prior communication")]];
  var MOOD = { alegre: LZ("Alegre", "Joyful"), interesada: LZ("Interesada", "Interested"), participativa: LZ("Participativa", "Engaged"), conectada: LZ("Conectada", "Connected"), cansada: LZ("Cansada", "Tired"), distraida: LZ("Distraída", "Distracted"), incomoda: LZ("Incómoda", "Uncomfortable") };
  var EVSUB = "board";
  function evalTab(x) {
    K.rpc("ev_eval_results", { p_id: x.event.id }).then(function (r) {
      var att = r.att || { n: 0, sent: 0, hidden: true, enabled: true, leads: [] };
      var tog = '<div class="pe-evsub"><button type="button" data-sub="board"' + (EVSUB === "board" ? ' class="on"' : "") + ">" + xx("Board", "Board") + " <i>" + r.n + "</i></button>" +
        '<button type="button" data-sub="att"' + (EVSUB === "att" ? ' class="on"' : "") + ">" + xx("Asistentes", "Attendees") + " <i>" + att.n + "</i></button></div>";
      function putB(h) { tabPut(tog + h); $$(".pe-evsub button").forEach(function (b) { b.onclick = function () { EVSUB = b.dataset.sub; evalTab(x); }; }); }
      if (EVSUB === "att") { putB(attView(att, r.closed)); return; }
      if (r.hidden) {
        putB('<div class="pe-empty">🔒 <b>' + r.n + xx(" de ", " of ") + (r.sent || 10) + xx("</b> respuesta(s) hasta ahora.", "</b> response(s) so far.") + (r.sent ? xx(" Los resultados se muestran cuando haya al menos 3 respuestas o al cerrar la evaluación (7 días después del evento). Así nadie puede saber quién contestó qué.", " Results are shown once there are at least 3 responses or when the evaluation closes (7 days after the event). That way no one can tell who answered what.") : xx(" La evaluación se envía a los 10 del Board al día siguiente del evento, a las 10:00 a.m.", " The evaluation is sent to the 10 Board members the day after the event, at 10:00 a.m.")) + "</div>");
        return;
      }
      var A = r.answers || [], n = A.length;
      function avg(k) { var v = A.map(function (a) { return +a[k]; }).filter(Boolean); return v.length ? v.reduce(function (s, y) { return s + y; }, 0) / v.length : null; }
      function cnt(k, v) { return A.filter(function (a) { return a[k] === v; }).length; }
      var mood = {}; A.forEach(function (a) { (a.mood || []).forEach(function (m) { mood[m] = (mood[m] || 0) + 1; }); });
      var rb = EQ.map(function (q) { var v = avg(q[0]); return v == null ? "" : '<div class="rb' + (v < 3.5 ? " lo" : "") + '"><span>' + q[1] + '</span><div class="tr"><i style="width:' + (v / 5 * 100) + '%"></i></div><em>' + v.toFixed(1) + "</em></div>"; }).join("");
      function segs(k, opts) { var t = Math.max(1, opts.reduce(function (s, o) { return s + cnt(k, o[0]); }, 0)); return '<div class="seg">' + opts.map(function (o) { var c = cnt(k, o[0]); return c ? '<i style="width:' + 100 * c / t + "%;background:" + o[2] + '">' + c + "</i>" : ""; }).join("") + '</div><div class="scale">' + opts.map(function (o) { return "<span>" + o[1] + "</span>"; }).join("") + "</div>"; }
      function notes(k, l) { var v = A.map(function (a) { return a[k]; }).filter(Boolean); return v.length ? "<h6>" + l + "</h6>" + v.map(function (t) { return "<p>“" + esc(t) + "”</p>"; }).join("") : ""; }
      var ov = avg("overall");
      putB(xx("<div class=\"att four\"><div class=\"nv\"><small>Calificación general</small><b>", "<div class=\"att four\"><div class=\"nv\"><small>Overall rating</small><b>") + (ov ? ov.toFixed(1) : "—") + xx("</b><span>de 5</span></div><div><small>Respondieron</small><b>", "</b><span>out of 5</span></div><div><small>Responded</small><b>") + n + xx(" de ", " of ") + Math.max(r.sent, n) + xx("</b><span>Board KAI", "</b><span>KAI Board") + (r.closed ? xx(" · cerrada", " · closed") : "") + "</span></div>" +
        xx("<div><small>¿Lo repetirían?</small><b>", "<div><small>Would they repeat it?</small><b>") + cnt("again", "yes") + xx(" Sí</b><span>", " Yes</b><span>") + cnt("again", "changes") + xx(" con cambios · ", " with changes · ") + cnt("again", "no") + xx(" no</span></div><div><small>Empezó a tiempo</small><b>", " no</span></div><div><small>Started on time</small><b>") + cnt("start", "ontime") + xx(" de ", " of ") + n + "</b><span>" + (cnt("start", "late15") + cnt("start", "late15plus")) + xx(" dicen que empezó tarde</span></div></div>", " say it started late</span></div></div>") +
        xx("<div class=\"ed\"><div class=\"bx\"><small>Calificaciones (promedio de 1 a 5)</small>", "<div class=\"ed\"><div class=\"bx\"><small>Ratings (average from 1 to 5)</small>") + rb + xx("<p class=\"st-muted\" style=\"margin:10px 0 0\">En rojo: lo que salió por debajo de 3.5.</p></div><div><div class=\"bx\"><small>¿Cómo vieron a la gente?</small><div class=\"tg\">", "<p class=\"st-muted\" style=\"margin:10px 0 0\">In red: anything below 3.5.</p></div><div><div class=\"bx\"><small>How did people seem?</small><div class=\"tg\">") +
        Object.keys(mood).sort(function (a, b) { return mood[b] - mood[a]; }).map(function (m) { return '<span class="' + (/cansada|distraida|incomoda/.test(m) ? "neg" : "") + '">' + MOOD[m] + "<b>" + mood[m] + "</b></span>"; }).join("") + "</div></div>" +
        xx("<div class=\"bx\"><small>Tiempo</small><p class=\"st-muted\" style=\"margin:6px 0 4px\">Inicio</p>", "<div class=\"bx\"><small>Time</small><p class=\"st-muted\" style=\"margin:6px 0 4px\">Start</p>") + segs("start", [["ontime", xx("A tiempo", "On time"), "#1a7f4b"], ["late15", xx("≤15 min tarde", "≤15 min late"), "#d6a23a"], ["late15plus", "+15 min", "#c9583c"]]) +
        xx("<p class=\"st-muted\" style=\"margin:14px 0 4px\">Duración</p>", "<p class=\"st-muted\" style=\"margin:14px 0 4px\">Length</p>") + segs("length", [["short", xx("Muy corta", "Too short"), "#9aa6bd"], ["ok", xx("Adecuada", "Just right"), "#1a7f4b"], ["long", xx("Muy larga", "Too long"), "#c9583c"]]) + "</div></div></div>" +
        xx("<div class=\"bx notes\"><small>Notas del equipo (sin nombre, en orden aleatorio)</small>", "<div class=\"bx notes\"><small>Team notes (no names, in random order)</small>") + (notes("good", xx("¿Qué salió bien?", "What went well?")) + notes("improve", xx("¿Qué debemos mejorar?", "What should we improve?")) + notes("time_note", xx("¿Qué parte se alargó o se quedó corta?", "Which part ran long or short?")) + notes("ideas", xx("Ideas o comentarios", "Ideas or comments")) || xx("<p class=\"st-muted\">Sin notas.</p>", "<p class=\"st-muted\">No notes.</p>")) + "</div>");
    }).catch(function (e) { tabPut('<p class="st-msg">' + esc(K.errMsg(e)) + "</p>"); });
  }

  var VIBE = { calido: LZ("Cálido", "Warm"), alegre: LZ("Alegre", "Joyful"), espiritual: LZ("Espiritual", "Spiritual"), familiar: LZ("Familiar", "Like family"), inspirador: LZ("Inspirador", "Inspiring"), relajado: LZ("Relajado", "Relaxed"), frio: LZ("Frío", "Cold"), aburrido: LZ("Aburrido", "Boring"), desorganizado: LZ("Desorganizado", "Disorganized") };
  var EVWHO = "all";
  function attView(att, closed) {
    if (att.hidden) return '<div class="pe-empty">🔒 <b>' + att.n + xx(" de ", " of ") + att.sent + xx("</b> respuesta(s) de asistentes hasta ahora.", "</b> attendee response(s) so far.") +
      (att.sent ? xx(" Los resultados se muestran cuando haya al menos 3 respuestas o al cerrar la evaluación (7 días después del evento).", " Results are shown once there are at least 3 responses or when the evaluation closes (7 days after the event).")
        : (att.enabled === false ? xx(" La evaluación de asistentes está desactivada para este evento (Editar evento → Después del evento).", " The attendee evaluation is turned off for this event (Edit event → After the event).")
          : xx(" Se envía al día siguiente del evento, a las 10:00 a.m., a cada persona que hizo check-in y tiene correo.", " It is sent the day after the event, at 10:00 a.m., to everyone who checked in and has an email."))) + "</div>" + leadsBox(att.leads);
    var ALL = att.answers || [], A = ALL.filter(function (a) { return EVWHO === "all" || a._who === EVWHO; }), n = A.length;
    function avg(k) { var v = A.map(function (a) { return a[k]; }).filter(function (v) { return typeof v === "number"; }); return v.length ? v.reduce(function (s, y) { return s + y; }, 0) / v.length : null; }
    function cnt(k, v) { return A.filter(function (a) { return a[k] === v; }).length; }
    var vibe = {}; A.forEach(function (a) { (a.vibe || []).forEach(function (m) { vibe[m] = (vibe[m] || 0) + 1; }); });
    var parts = [["r_atmos", xx("El ambiente", "The atmosphere")], ["r_venue", xx("El lugar", "The venue")], ["r_food", xx("La comida", "The food")], ["r_program", xx("El programa", "The program")], ["r_checkin", xx("El registro a la llegada", "Check-in on arrival")]];
    var rb = parts.map(function (q) { var v = avg(q[0]); return v == null ? "" : '<div class="rb' + (v < 3.5 ? " lo" : "") + '"><span>' + q[1] + '</span><div class="tr"><i style="width:' + (v / 5 * 100) + '%"></i></div><em>' + v.toFixed(1) + "</em></div>"; }).join("");
    function notes(k, l) { var v = A.map(function (a) { return a[k]; }).filter(Boolean); return v.length ? "<h6>" + l + "</h6>" + v.map(function (t) { return "<p>“" + esc(t) + "”</p>"; }).join("") : ""; }
    var ov = avg("overall"), wl = avg("welcome"), yes = cnt("again", "yes"), no = cnt("again", "no"), mem = ALL.filter(function (a) { return a._who === "member"; }).length, gue = ALL.filter(function (a) { return a._who === "guest"; }).length;
    var fl = '<div class="pe-evwho">' + [["all", xx("Todos", "All") + " (" + ALL.length + ")"], ["member", xx("Miembros", "Members") + " (" + mem + ")"], ["guest", xx("Invitados", "Guests") + " (" + gue + ")"]].map(function (o) { return '<button type="button" data-who="' + o[0] + '"' + (EVWHO === o[0] ? ' class="on"' : "") + ">" + o[1] + "</button>"; }).join("") + "</div>";
    setTimeout(function () { $$(".pe-evwho button").forEach(function (b) { b.onclick = function () { EVWHO = b.dataset.who; var sec = document.querySelector(".pe-evwrap"); if (sec) { sec.outerHTML = attView(att, closed); } }; }); }, 0);
    return '<div class="pe-evwrap">' + fl + xx("<div class=\"att four\"><div class=\"nv\"><small>Calificación general</small><b>", "<div class=\"att four\"><div class=\"nv\"><small>Overall rating</small><b>") + (ov ? ov.toFixed(1) : "—") + xx("</b><span>de 5</span></div><div><small>Respondieron</small><b>", "</b><span>out of 5</span></div><div><small>Responded</small><b>") + ALL.length + xx(" de ", " of ") + Math.max(att.sent, ALL.length) + "</b><span>" + xx("asistentes con correo", "attendees with email") + (closed ? xx(" · cerrada", " · closed") : "") + "</span></div>" +
      xx("<div><small>Se sintieron bienvenidos</small><b>", "<div><small>Felt welcome</small><b>") + (wl ? wl.toFixed(1) : "—") + xx("</b><span>de 5</span></div><div><small>¿Volverían?</small><b>", "</b><span>out of 5</span></div><div><small>Would come again?</small><b>") + yes + xx(" Sí", " Yes") + "</b><span>" + no + " No</span></div></div>" +
      xx("<div class=\"ed\"><div class=\"bx\"><small>Cada parte del evento (promedio de 1 a 5)</small>", "<div class=\"ed\"><div class=\"bx\"><small>Each part of the event (average from 1 to 5)</small>") + (rb || '<p class="st-muted">—</p>') + xx("<p class=\"st-muted\" style=\"margin:10px 0 0\">En rojo: lo que salió por debajo de 3.5. \"No aplica\" no cuenta en el promedio.</p></div>", "<p class=\"st-muted\" style=\"margin:10px 0 0\">In red: anything below 3.5. \"N/A\" does not count toward the average.</p></div>") +
      xx("<div><div class=\"bx\"><small>¿Cómo describieron el ambiente?</small><div class=\"tg\">", "<div><div class=\"bx\"><small>How did they describe the atmosphere?</small><div class=\"tg\">") +
      (Object.keys(vibe).sort(function (a, b) { return vibe[b] - vibe[a]; }).map(function (m) { return '<span class="' + (/frio|aburrido|desorganizado/.test(m) ? "neg" : "") + '">' + (VIBE[m] || m) + "<b>" + vibe[m] + "</b></span>"; }).join("") || '<span class="st-muted">—</span>') + "</div></div></div></div>" +
      xx("<div class=\"bx notes\"><small>Comentarios de asistentes (sin nombre, en orden aleatorio)</small>", "<div class=\"bx notes\"><small>Attendee comments (no names, in random order)</small>") + (notes("liked", xx("¿Qué fue lo que más les gustó?", "What did they like the most?")) + notes("improve", xx("¿Qué podríamos mejorar?", "What could we improve?")) || xx("<p class=\"st-muted\">Sin comentarios.</p>", "<p class=\"st-muted\">No comments.</p>")) + "</div>" + leadsBox(att.leads) + "</div>";
  }
  function leadsBox(L) {
    L = L || []; if (!L.length) return "";
    return xx("<div class=\"bx\" style=\"margin-top:14px\"><small>Invitados que quieren información para ser parte de KAI</small>", "<div class=\"bx\" style=\"margin-top:14px\"><small>Guests who want information about joining KAI</small>") +
      '<table class="pe sm"><tr><th>' + xx("Nombre", "Name") + "</th><th>" + xx("Correo o teléfono", "Email or phone") + "</th><th>" + xx("Fecha", "Date") + "</th></tr>" +
      L.map(function (l) { return "<tr><td><b>" + esc(l.name) + "</b></td><td>" + esc(l.contact) + "</td><td>" + esc(new Date(l.at).toLocaleDateString(lang() === "en" ? "en-US" : "es-US", { month: "short", day: "numeric" })) + "</td></tr>"; }).join("") + "</table></div>";
  }

  /* ---------- CREAR / EDITAR ---------- */
  var TASKS = ["Coordinador(a)", "Mesa de registro", "Bienvenida", "Alabanza", "Comida"];
  var TASK_EN = { "Coordinador(a)": "Coordinator", "Mesa de registro": "Registration desk", "Bienvenida": "Welcome", "Alabanza": "Worship", "Comida": "Food" };
  function taskName(t) { return lang() === "en" ? (TASK_EN[t] || t) : t; }
  function edit(x) {
    if (!K.has("admin", "president", "membership")) { K.put(K.denied()); return; }
    var CP = !!(x && x.copy), ED = !!(x && !CP);   // CP = copia de otro evento (se guarda como nuevo)
    var load = x ? Promise.resolve(x) : K.rpc("ev_staff_options").catch(function () { return null; });
    load.then(function (y) {
      var e = (x && x.event) || { status: "draft", audience: "open", max_guests: 10, pay_zelle: true, accept_vol: true, courtesy_per_board: 4, arrive_note: "Por favor llega 15 minutos antes.", arrive_note_en: "Please arrive 15 minutes early.", eval_enabled: true, price_adult: 0, price_child: 0 };
      var opts = (x && x.team_options) || (y && y.team_options) || [], series = (x && x.series_options) || (y && y.series_options) || [];
      var S = {}; TASKS.forEach(function (t) { S[t] = []; }); ((x && x.staff) || []).forEach(function (s) { (S[s.task] = S[s.task] || []).push(s.email); });
      var st = parts(e.starts_at), en = parts(e.ends_at); if (CP) { st = { date: "", time: e._time || "17:00" }; en = { time: e._end || "" }; }
      var paidEv = (+e.price_adult || 0) > 0 || (+e.price_child || 0) > 0;
      function f(l, inner, cls) { return '<div class="pe-f' + (cls ? " " + cls : "") + '"><small>' + l + "</small>" + inner + "</div>"; }
      function inp(n, v, t, ph) { return '<input class="st-in" name="' + n + '" type="' + (t || "text") + '" value="' + esc(v == null ? "" : v) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : "") + ">"; }
      function pair(l, a, b) { return '<div class="pe-pair"><div class="pe-pl">' + l + '</div><div class="g2">' + f(xx("<span class=\"pe-lg\">EN</span> Inglés", "<span class=\"pe-lg\">EN</span> English"), a) + f(xx("<span class=\"pe-lg\">ES</span> Español", "<span class=\"pe-lg\">ES</span> Spanish"), b) + '</div></div>'; }
      function ta(n, v) { return '<textarea class="st-in" name="' + n + '" rows="3">' + esc(v || "") + "</textarea>"; }
      function rad(n, v, o) { return '<div class="rad" data-r="' + n + '">' + o.map(function (q) { return '<button type="button" data-v="' + q[0] + '"' + (String(v) === String(q[0]) ? ' class="on"' : "") + ">" + q[1] + "</button>"; }).join("") + "</div>"; }
      var html = '<form id="pe-form" class="pe-form" novalidate><div>' +
        (CP ? '<div class="pe-copy">⧉ ' + xx("Copia de <b>", "Copy of <b>") + esc(e._from || "") + xx("</b>. Todo quedó igual: cambie solo lo que necesite (título, <b>fecha</b>, lugar, foto…) y oprima <b>Crear evento</b>. Se guarda como borrador nuevo; el evento original no cambia.", "</b>. Everything was copied: change only what you need (title, <b>date</b>, place, photo…) and press <b>Create event</b>. It is saved as a new draft; the original event does not change.") + "</div>" : "") +
        xx("<div class=\"pe-note-lang\">La página pública tiene el botón <b>English / Español</b>. Llene los dos idiomas para que todo cambie cuando los visitantes cambien de idioma. Si una caja en español o en inglés queda vacía, se muestra el otro idioma.</div>", "<div class=\"pe-note-lang\">The public page has an <b>English / Español</b> switch. Fill in both languages so everything changes when visitors switch. If a Spanish or English box is left empty, the other language is shown instead.</div>") +
        xx("<div class=\"pe-sec\"><h3>Datos del evento</h3><div class=\"in\">", "<div class=\"pe-sec\"><h3>Event details</h3><div class=\"in\">") +
        pair(xx("Título del evento *", "Event title *"), inp("title_en", e.title_en, "text", "KAI Christmas Gathering · San Diego"), inp("title", e.title, "text", "Convivio Navideño KAI · Zona San Diego")) +
        f(xx("Serie (opcional)", "Series (optional)"), '<input class="st-in" name="series" list="pe-series" value="' + esc(e.series || "") + xx("\" placeholder=\"Ej. Convivio Navideño 2026\"><datalist id=\"pe-series\">", "\" placeholder=\"e.g. Convivio Navideño 2026\"><datalist id=\"pe-series\">") + series.filter(Boolean).map(function (s) { return '<option value="' + esc(s) + '">'; }).join("") + "</datalist>" + xx("<span class=\"pe-hint\">Agrupa eventos relacionados (por ejemplo, el mismo evento en dos zonas) para comparar sus reportes. Solo la ve el equipo.</span>", "<span class=\"pe-hint\">Groups related events (for example, the same event in two locations) so their reports can be compared. Only the team sees it.</span>")) +
        '<div class="g3">' + f(xx("Fecha *", "Date *"), inp("date", st.date, "date")) + f(xx("Empieza *", "Starts *"), inp("time", st.time || "17:00", "time")) + f(xx("Termina", "Ends"), inp("end", en.time, "time")) + "</div>" +
        pair(xx("Descripción", "Description"), ta("description_en", e.description_en), ta("description", e.description)) +
        f(xx("Foto", "Photo"), '<div class="pe-photo" id="pe-ph" style="' + (e.photo_url ? "background-image:url(" + esc(e.photo_url) + ")" : "") + '"><div class="pe-phb"><button type="button" class="pe-phbtn" id="pe-adj"' + (e.photo_url ? "" : " hidden") + xx(">✥ Ajustar foto</button><label class=\"pe-phbtn\">", ">✥ Adjust photo</button><label class=\"pe-phbtn\">") + (e.photo_url ? xx("Cambiar foto", "Change photo") : xx("Subir foto", "Upload photo")) + '<input type="file" accept="image/*" id="pe-file" hidden></label></div></div><input type="hidden" name="photo_url" value="' + esc(e.photo_url || "") + '"><input type="hidden" name="photo_orig" value="' + esc(e.photo_orig || "") + '"><input type="hidden" name="photo_pos" value="' + esc(e.photo_pos ? JSON.stringify(e.photo_pos) : "") + '">') +
        "</div></div>" +
        xx("<div class=\"pe-sec\"><h3>Lugar</h3><div class=\"in\">", "<div class=\"pe-sec\"><h3>Location</h3><div class=\"in\">") + f(xx("Nombre del lugar", "Venue name"), inp("venue", e.venue, "text", xx("Iglesia o salón", "Church or hall"))) + f(xx("Dirección", "Address"), inp("address", e.address, "text", xx("Calle, ciudad, estado y código postal", "Street, city, state and ZIP code")).replace("<input ", '<input data-kaddr="line" ') + '<input type="hidden" name="lat" value="' + esc(e.lat == null ? "" : e.lat) + '"><input type="hidden" name="lng" value="' + esc(e.lng == null ? "" : e.lng) + '"><input type="hidden" name="place_id" value="' + esc(e.place_id || "") + '">') +
        '<div class="pe-mapp" id="pe-map">' + (e.address ? '<iframe loading="lazy" src="https://maps.google.com/maps?q=' + encodeURIComponent(e.address) + '&output=embed"></iframe>' : xx("El mapa aparece cuando escriba la dirección", "The map appears when you type the address")) + "</div>" +
        pair(xx("Nota de llegada", "Arrival note"), inp("arrive_note_en", e.arrive_note_en, "text", "Please arrive 15 minutes early."), inp("arrive_note", e.arrive_note, "text", "Por favor llega 15 minutos antes.")) + "</div></div>" +
        xx("<div class=\"pe-sec\"><h3>Registro</h3><div class=\"in\">", "<div class=\"pe-sec\"><h3>Registration</h3><div class=\"in\">") + f(xx("¿Quién se puede registrar?", "Who can register?"), rad("audience", e.audience, [["open", xx("Abierto: miembros e invitados", "Open: members and guests")], ["members", xx("Solo miembros", "Members only")]])) +
        f(xx("Tipo de evento", "Event type"), rad("price_mode", e.price_mode === "couple" ? (e.mixed ? "mixed" : "couple") : "person", [["person", xx("Personas", "Individuals")], ["couple", xx("Matrimonios", "Married couples")], ["mixed", xx("Matrimonios y personas", "Couples and individuals")]]) +
          '<span class="pe-hint" id="pe-mhint"' + (e.price_mode === "couple" ? "" : " hidden") + ">" + xx("Al registrarse, cada quien escoge <b>Con mi esposo(a)</b> o <b>Solo(a)</b>, así nadie se atora si viene sin cónyuge. «Matrimonios y personas» se anuncia abierto a los dos.", "When registering, each person picks <b>With my spouse</b> or <b>On my own</b>, so no one gets stuck if they come without a spouse. “Couples and individuals” is announced as open to both.") + "</span>" +
          '<span class="pe-hint" id="pe-chint"' + (e.price_mode === "couple" ? "" : " hidden") + ">" + xx("Evento para matrimonios: quien se registra agrega a su esposo(a) y puede agregar más parejas; se pide teléfono y correo de cada persona y cada quien recibe su QR. Si tiene costo, se cobra un precio por pareja y otro por persona sola; si uno de los dos cancela, se cancela la pareja.", "Event for married couples: the person registering adds their spouse and can add more couples; each person's phone and email are requested and each receives their own QR. If there is a cost, there is one price per couple and another per individual; if one of them cancels, the couple is cancelled.") + "</span>") +
        '<div class="g3">' + f(xx("Registro abierto hasta", "Registration open until"), inp("reg_until", e.reg_until, "date") + xx("<span class=\"pe-hint\">Incluye todo ese día. Si se deja vacío, el registro se cierra cuando empieza el evento.</span>", "<span class=\"pe-hint\">Includes that whole day. If left empty, registration closes when the event starts.</span>")) + f(xx("Cupo máximo", "Maximum capacity"), inp("capacity", e.capacity, "number", xx("Sin límite", "No limit"))) + f(xx("Invitados por persona", "Guests per person"), '<select class="st-in" name="max_guests">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return "<option" + (+e.max_guests === n ? " selected" : "") + ' value="' + n + '">' + (n ? xx("Hasta ", "Up to ") + n : xx("Sin invitados", "No guests")) + "</option>"; }).join("") + "</select>") +
          f(xx("Parejas por registro", "Couples per registration"), '<select class="st-in" name="max_couples"><option value="">' + xx("Sin límite", "No limit") + "</option>" + [1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map(function (n) { return "<option" + (+e.max_couples === n ? " selected" : "") + ' value="' + n + '">' + (n === 1 ? xx("Solo su matrimonio", "Only their own couple") : xx("Hasta ", "Up to ") + n) + "</option>"; }).join("") + "</select>" + xx("<span class=\"pe-hint\">Incluye su propio matrimonio. El cupo máximo siempre manda.</span>", "<span class=\"pe-hint\">Includes their own couple. The maximum capacity always applies.</span>")) + "</div>" +
        f(xx("Voluntarios", "Volunteers"), '<label class="pe-vtg' + (e.accept_vol ? " on" : "") + '"><input type="checkbox" name="accept_vol"' + (e.accept_vol ? " checked" : "") + '><span class="sw"></span><span><b>' + xx("Recibir voluntarios en este evento", "Accept volunteers for this event") + "</b><small>" + xx("Casi siempre sí. En la página del evento sale «¿Cómo asiste? Asistente / Voluntario».", "Almost always yes. The event page shows “How are you attending? Attendee / Volunteer”.") + "</small></span></label>" +
          '<div id="pe-volx"' + (e.accept_vol ? "" : " hidden") + ">" + inp("vol_note", e.vol_note, "text", xx("Indicaciones para voluntarios (opcional). Ej. Llegada de voluntarios: 4:30 p.m.", "Volunteer instructions (optional). E.g. Volunteers arrive at 4:30 p.m.")) + "</div>" +
          xx("<span class=\"pe-hint\">En la página del evento aparece la opción «Voluntario». No pagan y se cuentan aparte. En eventos con costo, alguien del equipo confirma a cada voluntario en Equipo y check-in. Se puede cambiar después.</span>", "<span class=\"pe-hint\">A “Volunteer” option appears on the event page. They don't pay and are counted separately. For paid events, someone on the team confirms each volunteer in Team and check-in. You can change this later.</span>")) +
        (e.status === "cancelled" ? xx("<div class=\"pe-cx\" style=\"margin-top:12px\"><b>Evento cancelado.</b> Ya no se puede volver a publicar; si se reprograma, cree un evento nuevo.</div>", "<div class=\"pe-cx\" style=\"margin-top:12px\"><b>Event cancelled.</b> It can no longer be published again; if it is rescheduled, create a new event.</div>") : f(xx("Estado", "Status"), rad("status", e.status, [["draft", xx("Borrador", "Draft")], ["published", xx("Publicado", "Published")], ["closed", xx("Registro cerrado", "Registration closed")]]) + xx("<span class=\"pe-hint\">Borrador: solo lo ve el equipo (use la vista previa). Publicado: aparece en la página de Eventos y se abre el registro.</span>", "<span class=\"pe-hint\">Draft: only the team can see it (use the preview). Published: it appears on the Events page and registration opens.</span>"))) + "</div></div>" +
        xx("<div class=\"pe-sec\"><h3>Costo</h3><div class=\"in\">", "<div class=\"pe-sec\"><h3>Cost</h3><div class=\"in\">") + f(xx("¿Tiene costo?", "Is there a cost?"), rad("paid", paidEv ? "1" : "0", [["0", xx("Gratis", "Free")], ["1", xx("Con costo", "Paid")]])) +
        '<div id="pe-cost"' + (paidEv ? "" : " hidden") + '>' + "" +
        '<div class="g2">' + f('<span id="pe-pal">' + (e.price_mode === "couple" ? xx("Precio por matrimonio", "Price per couple") : xx("Precio por adulto", "Price per adult")) + "</span>", inp("price_adult", paidEv ? e.price_adult : "", "number", "20")) + f(xx("Precio por persona sola", "Price per individual"), inp("price_single", paidEv && e.price_single != null ? e.price_single : "", "number", "30") + xx("<span class=\"pe-hint\">Para quien escoge «Solo(a)».</span>", "<span class=\"pe-hint\">For people who choose “On my own”.</span>")).replace('class="pe-f"', 'class="pe-f" id="pe-psf"') + "</div>" +
        f(xx("Formas de pago al registrarse", "Payment methods at registration"), '<label class="pe-chk"><input type="checkbox" name="pay_zelle"' + (e.pay_zelle !== false ? " checked" : "") + xx("> Zelle</label><label class=\"pe-chk off\"><input type=\"checkbox\" name=\"pay_card\" disabled> Tarjeta (Stripe) · próximamente</label>", "> Zelle</label><label class=\"pe-chk off\"><input type=\"checkbox\" name=\"pay_card\" disabled> Card (Stripe) · coming soon</label>")) +
        f(xx("Enlace de cortesía · personas por miembro del Board", "Courtesy link · people per Board member"), inp("courtesy_per_board", e.courtesy_per_board, "number")) +
        xx("<div class=\"note2\"><b>Board de KAI:</b> los 10 miembros del Board se registran sin costo automáticamente. <b>Pago en la puerta:</b> no se ofrece al registrarse; si alguien llega con un pago pendiente, el equipo lo cobra en el check-in.</div></div></div></div>", "<div class=\"note2\"><b>KAI Board:</b> the 10 Board members register at no cost automatically. <b>Pay at the door:</b> not offered at registration; if someone arrives with a pending payment, the team collects it at check-in.</div></div></div></div>") +
        "</div><div>" +
        xx("<div class=\"pe-sec\"><h3>Equipo asignado</h3><div class=\"in\" id=\"pe-team\"></div></div>", "<div class=\"pe-sec\"><h3>Assigned team</h3><div class=\"in\" id=\"pe-team\"></div></div>") +
        xx("<div class=\"pe-sec\"><h3>Después del evento</h3><div class=\"in\"><label class=\"pe-chk\"><input type=\"checkbox\" name=\"eval_enabled\"", "<div class=\"pe-sec\"><h3>After the event</h3><div class=\"in\"><label class=\"pe-chk\"><input type=\"checkbox\" name=\"eval_enabled\"") + (e.eval_enabled !== false ? " checked" : "") + xx("> Enviar la evaluación anónima a los 10 del Board al día siguiente (10:00 a.m.)</label>", "> Send the anonymous evaluation to the 10 Board members the next day (10:00 a.m.)</label>") + '<label class="pe-chk"><input type="checkbox" name="eval_attendees"' + (e.eval_attendees !== false ? " checked" : "") + xx("> Enviar también la evaluación a los asistentes que hicieron check-in (al día siguiente, 10:00 a.m.)</label></div></div>", "> Also send the evaluation to attendees who checked in (the next day, 10:00 a.m.)</label></div></div>") +
        xx("<div class=\"pe-sec\"><h3>Correos automáticos</h3><div class=\"in\"><div class=\"rem\"><span>Confirmación al registrarse</span><span class=\"pe-pill g\">Activo</span></div><div class=\"rem\"><span>Recordatorio · 4 días antes</span><span class=\"pe-pill g\">Activo</span></div><div class=\"rem\"><span>Recordatorio · 2 días antes</span><span class=\"pe-pill g\">Activo</span></div><div class=\"rem\"><span>Recordatorio · el mismo día, 9:00 a.m.</span><span class=\"pe-pill g\">Activo</span></div><p class=\"st-muted\" style=\"margin:8px 0 0\">Cada persona recibe los correos en el idioma en que se registró.</p></div></div>", "<div class=\"pe-sec\"><h3>Automatic emails</h3><div class=\"in\"><div class=\"rem\"><span>Confirmation at registration</span><span class=\"pe-pill g\">Active</span></div><div class=\"rem\"><span>Reminder · 4 days before</span><span class=\"pe-pill g\">Active</span></div><div class=\"rem\"><span>Reminder · 2 days before</span><span class=\"pe-pill g\">Active</span></div><div class=\"rem\"><span>Reminder · same day, 9:00 a.m.</span><span class=\"pe-pill g\">Active</span></div><p class=\"st-muted\" style=\"margin:8px 0 0\">Each person receives the emails in the language they registered in.</p></div></div>") +
        '<p class="st-msg" id="pe-m"></p><div class="pe-save"><a class="btn navy" href="' + (ED ? "#/staff/event/" + e.id : "#/staff/events") + xx("\">Cancelar</a><button class=\"btn ol\" type=\"button\" id=\"pe-prev\">Guardar y ver vista previa</button><button class=\"btn gold\" type=\"submit\">", "\">Cancel</a><button class=\"btn ol\" type=\"button\" id=\"pe-prev\">Save and preview</button><button class=\"btn gold\" type=\"submit\">") + (ED ? xx("Guardar cambios", "Save changes") : xx("Crear evento", "Create event")) + "</button></div></div></form>";
      K.put(K.hero(null, ED ? xx("Editar evento", "Edit event") : xx("Eventos", "Events"), ED ? ttl(e) : CP ? xx("Nuevo evento (copia)", "New event (copy)") : xx("Nuevo evento", "New event"), null, [ED ? "#/staff/event/" + e.id : "#/staff/events", ED ? xx("Evento", "Event") : xx("Eventos", "Events")]) + K.body(html));
      var F = $("#pe-form"), R = { audience: e.audience, status: e.status, paid: paidEv ? "1" : "0", price_mode: e.price_mode === "couple" ? (e.mixed ? "mixed" : "couple") : "person" };
      F.elements.accept_vol.onchange = function () { $("#pe-volx").hidden = !this.checked; this.closest(".pe-vtg").classList.toggle("on", this.checked); };
      $$("[data-r]", F).forEach(function (g) { $$("button", g).forEach(function (b) { b.onclick = function () { R[g.dataset.r] = b.dataset.v; $$("button", g).forEach(function (z) { z.classList.toggle("on", z === b); }); if (g.dataset.r === "paid") $("#pe-cost").hidden = b.dataset.v !== "1";
        if (g.dataset.r === "price_mode" || g.dataset.r === "paid") mgSync(); }; }); });
      function mgSync() {
        var cp = R.price_mode !== "person";
        $("#pe-pal").textContent = cp ? xx("Precio por matrimonio", "Price per couple") : xx("Precio por adulto", "Price per adult");
        $("#pe-chint").hidden = !cp; $("#pe-mhint").hidden = !cp; $("#pe-psf").hidden = !cp;
        F.elements.max_guests.closest(".pe-f").hidden = cp; F.elements.max_couples.closest(".pe-f").hidden = !cp;
      }
      mgSync();
      function drawTeam() {
        $("#pe-team").innerHTML = Object.keys(S).map(function (t) {
          return '<div class="asg" data-t="' + esc(t) + '"><b>' + esc(taskName(t)) + '</b><div class="chips">' + S[t].map(function (em) { var o = opts.filter(function (z) { return z.email === em; })[0]; return '<span>' + esc(o ? o.name : em) + ' <button type="button" data-rm="' + esc(em) + xx("\" aria-label=\"Quitar\">×</button></span>", "\" aria-label=\"Remove\">×</button></span>"); }).join("") +
            xx("<select class=\"pe-add\"><option value=\"\">+ Agregar</option>", "<select class=\"pe-add\"><option value=\"\">+ Add</option>") + opts.filter(function (o) { return S[t].indexOf(o.email) < 0; }).map(function (o) { return '<option value="' + esc(o.email) + '">' + esc(o.name) + "</option>"; }).join("") + "</select></div></div>";
        }).join("") + xx("<div class=\"asg\"><input class=\"st-in\" id=\"pe-nt\" placeholder=\"+ Otra tarea (ej. Niños, Sonido) · presione Enter\"></div><p class=\"st-muted\" style=\"margin:10px 0 0\">Cuando se publique el evento, cada persona recibe un correo con su asignación.</p>", "<div class=\"asg\"><input class=\"st-in\" id=\"pe-nt\" placeholder=\"+ Another task (e.g. Kids, Sound) · press Enter\"></div><p class=\"st-muted\" style=\"margin:10px 0 0\">When the event is published, each person receives an email with their assignment.</p>");
        $$("#pe-team .pe-add").forEach(function (s) { s.onchange = function () { var t = s.closest(".asg").dataset.t; if (s.value) { S[t].push(s.value); drawTeam(); } }; });
        $$("#pe-team [data-rm]").forEach(function (b) { b.onclick = function () { var t = b.closest(".asg").dataset.t; S[t] = S[t].filter(function (z) { return z !== b.dataset.rm; }); drawTeam(); }; });
        var nt = $("#pe-nt"); nt.onkeydown = function (ev) { if (ev.key === "Enter") { ev.preventDefault(); var v = nt.value.trim(); if (v && !S[v]) { S[v] = []; drawTeam(); } } };
      }
      drawTeam();
      var adr = F.elements.address, mt = null; adr.oninput = function () { clearTimeout(mt); mt = setTimeout(function () { var v = adr.value.trim(); $("#pe-map").innerHTML = v.length > 8 ? '<iframe loading="lazy" src="https://maps.google.com/maps?q=' + encodeURIComponent(v) + '&output=embed"></iframe>' : xx("El mapa aparece cuando escriba la dirección", "The map appears when you type the address"); }, 700); };
      var PH = { orig: null };   // archivo original en memoria (para volver a ajustar sin perder calidad)
      $("#pe-file").onchange = function () {
        var file = this.files[0]; this.value = ""; if (!file) return;
        cropEvent(file, null, function (blob, pos) { PH.orig = file; uploadPhoto(blob, F, pos, file); });
      };
      $("#pe-adj").onclick = function () {
        var pos = null; try { pos = JSON.parse(F.elements.photo_pos.value || "null"); } catch (er) { pos = null; }
        var src = PH.orig ? Promise.resolve(PH.orig) : fetch(F.elements.photo_orig.value || F.elements.photo_url.value).then(function (r) { if (!r.ok) throw new Error("foto"); return r.blob(); });
        $("#pe-m").textContent = xx("Abriendo la foto…", "Opening the photo…");
        src.then(function (file) { $("#pe-m").textContent = ""; var hasOrig = !!(PH.orig || F.elements.photo_orig.value);
          cropEvent(file, hasOrig ? pos : null, function (blob, p2) { uploadPhoto(blob, F, p2, hasOrig ? null : file); }); })
          .catch(function () { $("#pe-m").textContent = xx("No se pudo abrir la foto. Use “Cambiar foto” para subirla de nuevo.", "Could not open the photo. Use “Change photo” to upload it again."); });
      };
      F.onsubmit = function (ev) {
        ev.preventDefault();
        var v = function (n) { return (F.elements[n] && F.elements[n].value || "").trim(); }, m = $("#pe-m");
        if (!v("title_en") || !v("title")) return (m.textContent = xx("Escriba el título del evento en inglés y en español.", "Enter the event title in English and in Spanish."));
        if (!v("date") || !v("time")) return (m.textContent = xx("Escriba la fecha y la hora de inicio.", "Enter the date and start time."));
        if (R.paid === "1" && !(+v("price_adult") > 0)) return (m.textContent = R.price_mode !== "person" ? xx("Escriba el precio por matrimonio o elija Gratis.", "Enter the price per couple, or choose Free.") : xx("Escriba el precio por adulto o elija Gratis.", "Enter the price per adult, or choose Free."));
        if (R.paid === "1" && R.price_mode !== "person" && !(+v("price_single") > 0)) return (m.textContent = xx("Escriba el precio por persona sola (para quien viene sin su esposo(a)).", "Enter the price per individual (for people coming without their spouse)."));
        var staff = []; Object.keys(S).forEach(function (t) { S[t].forEach(function (em) { staff.push({ task: t, email: em }); }); });
        var p = { id: ED ? e.id : "", title: v("title"), title_en: v("title_en"), series: v("series"), starts_at: toIso(v("date"), v("time")), ends_at: v("end") ? toIso(v("date"), v("end")) : "",
          venue: v("venue"), address: v("address"), description: v("description"), description_en: v("description_en"), photo_url: v("photo_url"), photo_orig: v("photo_orig"), photo_pos: v("photo_pos"), arrive_note: v("arrive_note"), arrive_note_en: v("arrive_note_en"),
          audience: R.audience, status: R.status, reg_until: v("reg_until"), capacity: v("capacity"), max_guests: v("max_guests"),
          price_adult: R.paid === "1" ? v("price_adult") : "0", price_child: "0", price_mode: R.price_mode === "person" ? "person" : "couple", max_couples: F.elements.max_couples.value,
          pay_zelle: F.elements.pay_zelle.checked, pay_card: false, courtesy_per_board: v("courtesy_per_board") || "4", eval_enabled: F.elements.eval_enabled.checked, eval_attendees: F.elements.eval_attendees.checked, staff: staff };
        var prev = F._prev; F._prev = false;
        var changed = ED && (e.status === "published" || e.status === "closed") && (x.people_active || 0) > 0 &&
          (new Date(e.starts_at).getTime() !== new Date(p.starts_at).getTime() || String(e.ends_at ? new Date(e.ends_at).getTime() : "") !== String(p.ends_at ? new Date(p.ends_at).getTime() : "") ||
           (e.venue || "") !== p.venue || (e.address || "") !== p.address);
        if (changed && F._notify == null) {
          var ovn = K.modal(xx("<h3>¿Avisar a los registrados?</h3><div class=\"bd\"><p style=\"margin:0 0 12px\">Cambió la fecha, la hora o el lugar. Hay <b>", "<h3>Notify registered people?</h3><div class=\"bd\"><p style=\"margin:0 0 12px\">The date, time or place changed. There are <b>") + x.people_active + xx(" personas registradas</b>.</p><ul><li>Si les avisa, reciben un correo (en su idioma) con los datos nuevos y botones para actualizar su calendario.</li><li>Los recordatorios ya saldrán con los datos nuevos.</li></ul>", " registered people</b>.</p><ul><li>If you notify them, they receive an email (in their language) with the new details and buttons to update their calendar.</li><li>Reminders will already go out with the new details.</li></ul>") +
            xx("<div class=\"ft\"><button class=\"btn navy\" id=\"nt-no\">Guardar sin avisar</button><button class=\"btn gold\" id=\"nt-yes\">Guardar y avisar</button></div></div>", "<div class=\"ft\"><button class=\"btn navy\" id=\"nt-no\">Save without notifying</button><button class=\"btn gold\" id=\"nt-yes\">Save and notify</button></div></div>"));
          $("#nt-yes", ovn).onclick = function () { F._notify = true; ovn.remove(); F._prev = prev; F.onsubmit({ preventDefault: function () {} }); };
          $("#nt-no", ovn).onclick = function () { F._notify = false; ovn.remove(); F._prev = prev; F.onsubmit({ preventDefault: function () {} }); };
          return;
        }
        p.notify = !!F._notify; F._notify = null;
        var win = prev ? window.open("about:blank", "_blank") : null;
        var b = $("button[type=submit]", F); b.disabled = true; m.textContent = xx("Guardando…", "Saving…");
        var more = { price_single: R.paid === "1" ? v("price_single") : "", mixed: R.price_mode === "mixed", accept_vol: F.elements.accept_vol.checked, vol_note: v("vol_note") };
        K.rpc("ev_staff_save", { p: p }).then(function (id) { return K.rpc("ev_staff_save_more", { p_id: id, p: more }).then(function () { return id; }); }).then(function (id) {
          var g = { lat: v("lat"), lng: v("lng"), place_id: v("place_id") };   // ubicación de Google para mapas (si la función todavía no existe, no pasa nada)
          if (g.place_id || v("address") !== (e.address || "")) K.rpc("ev_staff_geo", { p_id: id, p_lat: g.lat ? +g.lat : null, p_lng: g.lng ? +g.lng : null, p_place_id: g.place_id || null }).catch(function () {});
          if (prev) {
            return K.rpc("ev_staff_get", { p_id: id }).then(function (y) {
              var u = SITE + "/ev/" + y.event.slug + "?preview=1";
              if (win && !win.closed) win.location.href = u; else window.open(u, "_blank");
              K.toast(xx("Guardado. La vista previa se abrió en otra pestaña.", "Saved. The preview opened in another tab."));
              if (!ED) KGO("/staff/event/" + id + "/edit"); else { b.disabled = false; m.textContent = ""; }
            });
          } if (window.KAIEV_KICK) KAIEV_KICK(); K.toast(R.status === "published" ? xx("Evento guardado y publicado", "Event saved and published") : xx("Evento guardado", "Event saved")); KGO("/staff/event/" + id); })
          .catch(function (er) { b.disabled = false; m.textContent = err(er); if (win && !win.closed) win.close(); });
      };
      $("#pe-prev").onclick = function () { F._prev = true; setTimeout(function () { F._prev = false; }, 0); if (F.requestSubmit) F.requestSubmit(); else F.onsubmit({ preventDefault: function () {} }); };
    });
  }
  /* ---------- borrador: aviso grande con lista y botón Publicar ---------- */
  function checks(x) {
    var e = x.event, st = x.staff || [], paid = (+e.price_adult || 0) > 0 || (+e.price_child || 0) > 0;
    return [
      [!!(e.title && e.title_en), xx("Título en inglés y español", "Title in English and Spanish"), xx("Falta el título en un idioma", "Title missing in one language")],
      [!!(e.description && e.description_en), xx("Descripción en los dos idiomas", "Description in both languages"), xx("Falta la descripción en un idioma", "Description missing in one language")],
      [true, xx("Fecha y hora", "Date and time"), ""],
      [!!e.photo_url, xx("Foto", "Photo"), xx("Sin foto", "No photo")],
      [!!e.address, xx("Dirección", "Address"), xx("Sin dirección todavía", "No address yet")],
      [true, paid ? xx("Precio ", "Price ") + money(e.price_adult) + (e.price_mode === "couple" ? xx(" por matrimonio", " per couple") : "") : xx("Evento gratis", "Free event"), ""],
      [st.length > 0, xx("Equipo asignado", "Team assigned") + " (" + st.length + ")", xx("Sin equipo asignado", "No team assigned")]
    ];
  }
  function draftBox(x) {
    var e = x.event, c = checks(x);
    var h = '<div class="pe-draft"><div class="ic">✎</div><div><b>' + xx("Este evento es un borrador", "This event is a draft") + "</b><p>" +
      xx("Solo lo ve el equipo. Cuando lo publique, aparece en kaie44.org y se abre el registro.", "Only the team can see it. When you publish it, it appears on kaie44.org and registration opens.") + '</p><div class="ck">' +
      c.map(function (k) { return k[0] ? "<span>✓ " + esc(k[1]) + "</span>" : '<span class="w">⚠ ' + esc(k[2]) + "</span>"; }).join("") + "</div></div>" +
      '<div class="ac"><button class="pb" id="pe-pub">' + xx("Publicar evento", "Publish event") + '</button><a class="pv" target="_blank" rel="noopener" href="' + SITE + "/ev/" + esc(e.slug) + '?preview=1">' + xx("Vista previa ↗", "Preview ↗") + "</a></div></div>";
    var bar = $(".pe-bar"); if (!bar) return; bar.insertAdjacentHTML("beforebegin", h);
    $("#pe-pub").onclick = function () { publishModal(x); };
  }
  function publishModal(x) {
    var e = x.event, paid = (+e.price_adult || 0) > 0 || (+e.price_child || 0) > 0, st = x.staff || [];
    var miss = checks(x).filter(function (k) { return !k[0]; });
    var ov = K.modal("<h3>" + xx("¿Publicar este evento?", "Publish this event?") + '</h3><div class="bd"><p style="margin:0 0 12px"><b>' + esc(ttl(e)) + "</b> · " + esc(ldate(e.starts_at)) + "</p>" +
      '<ul style="margin:0 0 14px"><li>' + xx("Aparece en la página de Eventos de kaie44.org y se abre el registro.", "It appears on the kaie44.org Events page and registration opens.") + "</li>" +
      (paid ? "<li>" + xx("Cada miembro del Board recibe por correo su enlace de cortesía.", "Each Board member receives their courtesy link by email.") + "</li>" : "") +
      (st.length ? "<li>" + (st.length === 1 ? xx("La persona asignada del equipo recibe un correo con su tarea.", "The assigned team member receives an email with their task.") : xx("Las " + st.length + " personas del equipo reciben un correo con su tarea.", "The " + st.length + " team members receive an email with their task.")) + "</li>" : "") +
      "<li>" + xx("Puede seguir editándolo después; si cambia la fecha, hora o lugar, el panel le pregunta si quiere avisar a los registrados.", "You can keep editing it afterwards; if the date, time or place changes, the panel asks whether to notify registered people.") + "</li></ul>" +
      (miss.length ? '<div class="pe-due-box" style="margin:0 0 14px"><b>' + xx("Pendiente:", "Still missing:") + "</b> " + miss.map(function (k) { return esc(k[2]); }).join(" · ") + ". " + xx("Puede publicar de todos modos y completarlo después.", "You can publish anyway and complete it later.") + "</div>" : "") +
      '<p class="st-msg" id="pb-m"></p><div class="ft"><button class="btn navy" data-close>' + xx("Todavía no", "Not yet") + '</button><button class="btn gold" id="pb-go">' + xx("Sí, publicar", "Yes, publish") + "</button></div></div>");
    $("#pb-go", ov).onclick = function () {
      var b = this; b.disabled = true; b.textContent = xx("Publicando…", "Publishing…");
      var p = Object.assign({}, e, { status: "published" }); delete p.staff;
      if (p.photo_pos && typeof p.photo_pos === "object") p.photo_pos = JSON.stringify(p.photo_pos);
      K.rpc("ev_staff_save", { p: p }).then(function () {
        ov.remove(); K.toast(xx("¡Evento publicado! Ya está en kaie44.org.", "Event published! It's now live on kaie44.org."));
        detail(e.id, "regs");
      }).catch(function (er) { b.disabled = false; b.textContent = xx("Sí, publicar", "Yes, publish"); $("#pb-m", ov).textContent = err(er); });
    };
  }
  function delEvent(x) {
    var e = x.event, ov = K.modal(xx("<h3>Eliminar evento</h3><div class=\"bd\"><p style=\"margin:0 0 12px\">Se eliminará <b>", "<h3>Delete event</h3><div class=\"bd\"><p style=\"margin:0 0 12px\"><b>") + esc(ttl(e)) + xx("</b> por completo, con su equipo asignado y sus enlaces de cortesía. Nadie se ha registrado todavía.</p><p class=\"st-msg\" id=\"dl-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>No eliminar</button><button class=\"btn danger\" id=\"dl-go\">Sí, eliminar</button></div></div>", "</b> will be deleted completely, with its assigned team and its courtesy links. No one has registered yet.</p><p class=\"st-msg\" id=\"dl-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>Don't delete</button><button class=\"btn danger\" id=\"dl-go\">Yes, delete</button></div></div>"));
    var armed = false;
    $("#dl-go", ov).onclick = function () {
      var b = this; if (!armed) { armed = true; b.textContent = xx("Confirmar: eliminar para siempre", "Confirm: delete forever"); return; }
      b.disabled = true; K.rpc("ev_staff_delete", { p_id: e.id }).then(function () { ov.remove(); K.toast(xx("Evento eliminado", "Event deleted")); KGO("/staff/events"); }).catch(function (er) { b.disabled = false; $("#dl-m", ov).textContent = err(er); });
    };
  }
  function cancelEvent(x) {
    var e = x.event, ov = K.modal(xx("<h3>Cancelar evento</h3><div class=\"bd\"><p style=\"margin:0 0 12px\"><b>", "<h3>Cancel event</h3><div class=\"bd\"><p style=\"margin:0 0 12px\"><b>") + esc(ttl(e)) + xx("</b> tiene <b>", "</b> has <b>") + (x.people_active || 0) + xx(" persona(s)</b> registradas.</p>", " person(s)</b> registered.</p>") +
      xx("<div class=\"st-f\"><small>Motivo (se incluye en el correo a los registrados)</small><textarea class=\"st-in\" id=\"cx-r\" rows=\"3\" placeholder=\"Ej. Por causas de fuerza mayor tuvimos que cancelar este convivio. Pronto anunciaremos la nueva fecha.\"></textarea></div>", "<div class=\"st-f\"><small>Reason (included in the email to registered people)</small><textarea class=\"st-in\" id=\"cx-r\" rows=\"3\" placeholder=\"e.g. Due to circumstances beyond our control we had to cancel this gathering. We will announce the new date soon.\"></textarea></div>") +
      xx("<ul style=\"margin:14px 0\"><li>A cada registrado e invitado con correo le llega un aviso de cancelación.</li><li>Se detienen los recordatorios y la evaluación.</li>", "<ul style=\"margin:14px 0\"><li>Every registered person and guest with an email receives a cancellation notice.</li><li>Reminders and the evaluation are stopped.</li>") + (x.paid_groups ? "<li><b>" + x.paid_groups + xx(" registro(s) ya pagaron:</b> quedarán como “Reembolso pendiente” para Tesorería.</li>", " registration(s) already paid:</b> they will be marked “Refund pending” for Treasury.</li>") : "") +
      xx("<li>El evento no se borra: queda en el panel con todos sus datos.</li></ul><p class=\"st-msg\" id=\"cx-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>No cancelar</button><button class=\"btn danger\" id=\"cx-go\">Cancelar evento</button></div></div>", "<li>The event is not deleted: it stays in the panel with all its data.</li></ul><p class=\"st-msg\" id=\"cx-m\"></p><div class=\"ft\"><button class=\"btn navy\" data-close>Don't cancel</button><button class=\"btn danger\" id=\"cx-go\">Cancel event</button></div></div>"));
    var armed = false;
    $("#cx-go", ov).onclick = function () {
      var b = this, r = $("#cx-r", ov).value.trim();
      if (!r) { $("#cx-m", ov).textContent = EMSG.reason_required; return; }
      if (!armed) { armed = true; b.textContent = xx("Sí, cancelar y avisar a todos", "Yes, cancel and notify everyone"); return; }
      b.disabled = true; K.rpc("ev_staff_cancel_event", { p_id: e.id, p_reason: r }).then(function (res) {
        if (window.KAIEV_KICK) KAIEV_KICK(); ov.remove(); K.toast(xx("Evento cancelado · ", "Event cancelled · ") + (res.emails || 0) + xx(" aviso(s) en camino", " notice(s) on the way")); detail(e.id, "regs");
      }).catch(function (er) { b.disabled = false; $("#cx-m", ov).textContent = err(er); });
    };
  }
  // Sube la foto recortada; si hay un original nuevo, lo guarda también (para volver a ajustar después)
  function uploadPhoto(blob, F, pos, orig) {
    var c = K.sb(); if (!c) return; var m = $("#pe-m");
    var stamp = Date.now() + "-" + Math.random().toString(36).slice(2, 7), name = "ev-" + stamp + ".jpg";
    m.textContent = xx("Subiendo la foto…", "Uploading photo…");
    var up = function (n, b) { return c.storage.from("event-photos").upload(n, b, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" }).then(function (r) { if (r.error) throw r.error; return c.storage.from("event-photos").getPublicUrl(n).data.publicUrl; }); };
    (orig ? shrink(orig, 2400).then(function (b) { return up("orig-" + stamp + ".jpg", b); }) : Promise.resolve(null)).then(function (ou) {
      if (ou) F.elements.photo_orig.value = ou;
      return up(name, blob);
    }).then(function (url) {
      F.elements.photo_url.value = url; F.elements.photo_pos.value = pos ? JSON.stringify(pos) : "";
      $("#pe-ph").style.backgroundImage = "url(\"" + url + "\")"; $("#pe-adj").hidden = false;
      var lb = $("#pe-ph label"); if (lb && lb.firstChild) lb.firstChild.nodeValue = xx("Cambiar foto", "Change photo");
      m.textContent = xx("Foto lista. Recuerde guardar el evento.", "Photo ready. Remember to save the event.");
    }).catch(function (er) { m.textContent = xx("No se pudo subir la foto: ", "Could not upload the photo: ") + (er && er.message ? er.message : K.errMsg(er)); });
  }
  // Ajustar la foto: arrastrar para mover y deslizar para acercar/alejar (formato 16:10, como la tarjeta del evento)
  function cropEvent(file, start, done) {
    var W = 1600, H = 1000, pos = start && start.z ? { x: +start.x || 0, y: +start.y || 0, z: +start.z || 1 } : { x: 0, y: 0, z: 1 }, url = URL.createObjectURL(file), nat = { w: 1, h: 1 }, o = { ox: 0, oy: 0 };
    var ov = K.modal(xx("<h3>Ajustar la foto del evento</h3><div class=\"bd\"><p style=\"margin:0 0 12px\">Arrastre la foto para moverla y use la barra para acercar o alejar. Lo que ve en el marco es exactamente lo que se publica.</p>", "<h3>Adjust the event photo</h3><div class=\"bd\"><p style=\"margin:0 0 12px\">Drag the photo to move it and use the slider to zoom in or out. What you see in the frame is exactly what is published.</p>") +
      '<div class="pe-crop"><img alt=""><i class="g1"></i><i class="g2"></i></div>' +
      '<div class="pe-zoom"><span>−</span><input type="range" min="1" max="3" step="0.01" value="' + pos.z + xx("\" aria-label=\"Acercar\"><span>+</span></div>", "\" aria-label=\"Zoom\"><span>+</span></div>") +
      xx("<div class=\"ft\"><button class=\"btn navy\" data-close>Cancelar</button><button class=\"btn gold\" id=\"pc-ok\">Usar esta foto</button></div></div>", "<div class=\"ft\"><button class=\"btn navy\" data-close>Cancel</button><button class=\"btn gold\" id=\"pc-ok\">Use this photo</button></div></div>"));
    var box = $(".pe-crop", ov), im = $("img", box), rg = $("input", ov);
    function draw() {
      var bw = box.clientWidth, bh = box.clientHeight, base = Math.max(bw / nat.w, bh / nat.h), sc = base * pos.z, dw = nat.w * sc, dh = nat.h * sc;
      o = { ox: (dw - bw) / 2, oy: (dh - bh) / 2 };
      im.style.width = dw + "px"; im.style.height = dh + "px"; im.style.left = (-o.ox - pos.x * o.ox) + "px"; im.style.top = (-o.oy - pos.y * o.oy) + "px";
    }
    im.onload = function () { nat = { w: im.naturalWidth, h: im.naturalHeight }; draw(); };
    im.src = url;
    var drag = null;
    box.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; try { box.setPointerCapture(e.pointerId); } catch (er) {} box.classList.add("dg"); });
    box.addEventListener("pointermove", function (e) {
      if (!drag) return;
      pos.x = o.ox > 0 ? Math.max(-1, Math.min(1, drag.px - (e.clientX - drag.x) / o.ox)) : 0;
      pos.y = o.oy > 0 ? Math.max(-1, Math.min(1, drag.py - (e.clientY - drag.y) / o.oy)) : 0; draw();
    });
    function up() { drag = null; box.classList.remove("dg"); }
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    rg.addEventListener("input", function () { pos.z = +rg.value; draw(); });
    window.addEventListener("resize", draw);
    $("#pc-ok", ov).onclick = function () {
      var b = this; b.disabled = true; b.textContent = xx("Preparando…", "Preparing…");
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var base = Math.max(W / nat.w, H / nat.h), sc = base * pos.z, dw = nat.w * sc, dh = nat.h * sc, ox = (dw - W) / 2, oy = (dh - H) / 2;
      c.getContext("2d").drawImage(im, -ox - pos.x * ox, -oy - pos.y * oy, dw, dh);
      c.toBlob(function (blob) { URL.revokeObjectURL(url); window.removeEventListener("resize", draw); ov.remove(); done(blob, pos); }, "image/jpeg", 0.85);
    };
  }
  function shrink(file, max) {
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(1, (max || 1600) / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); c.toBlob(function (b) { URL.revokeObjectURL(u); ok(b || file); }, "image/jpeg", 0.82); };
      img.onerror = function () { ok(file); }; img.src = u;
    });
  }


  /* ---------- SEGUIMIENTO: página propia (#/staff/follow) ---------- */
  var FB = { at: 0, data: null }, FB_PER = "90";
  function fbLoad(force) {
    if (!force && FB.data && Date.now() - FB.at < 60e3) return Promise.resolve(FB.data);
    return K.rpc("staff_followup_board").then(function (d) { FB.data = d || []; FB.at = Date.now(); return FB.data; });
  }
  function fbFirst(i) { var t = null; (i.notes || []).forEach(function (n) { if (n.kind !== "assign" && n.status !== "noanswer") { var d = new Date(n.at).getTime(); if (t === null || d < t) t = d; } }); return t; }
  function fbEvent(e) {
    var start = new Date(e.starts_at).getTime(), dl = start + 48 * 3600e3, now = Date.now();
    var F = (e.list || []).map(function (i) { var st = fuStage(i); return { i: i, st: st, first: fbFirst(i), owner: i.owner, need: i.cat !== "paid", apps: !!(i.apps && i.apps.length), paid: i.cat === "paid", intr: i.status === "interested" || i.status === "will_apply" || !!(i.apps && i.apps.length), will: i.status === "will_apply" || !!(i.apps && i.apps.length), cb: i.callback_on ? String(i.callback_on).slice(0, 10) : "" }; });
    var c = function (f) { return F.filter(f).length; };
    var pend = c(function (f) { return f.st === "pend"; }), done = c(function (f) { return f.st === "done"; }), apps = c(function (f) { return f.apps; });
    var last = F.reduce(function (m, f) { return f.first && f.first > m ? f.first : m; }, start);
    var complete = F.length > 0 && pend === 0;
    var due = F.some(function (f) { return f.st === "pend" && f.cb && f.cb <= fuToday(); });
    var archived = !due && (e.fu_state === "closed" || (e.fu_state !== "open" && complete && now - last > 3 * 864e5));
    var days = Math.round((Date.parse(parts(new Date(now).toISOString()).date) - Date.parse(parts(e.starts_at).date)) / 864e5);
    var status = complete ? "ok" : now < dl ? "in" : days > 30 ? "late30" : "late";
    return { e: e, F: F, start: start, dl: dl, pend: pend, done: done, tot: pend + done, apps: apps, complete: complete, last: last, archived: archived, status: status, days: days };
  }
  function fbStats(E, from, to) {
    var now = Date.now(), F = [];
    E.forEach(function (x) { if (x.start >= from && x.start < to) x.F.forEach(function (f) { F.push({ f: f, x: x }); }); });
    var meas = F.filter(function (o) { return o.f.need && (o.f.first || now > o.x.dl); });
    var ontime = meas.filter(function (o) { return o.f.first && o.f.first <= o.x.dl; });
    var firsts = F.filter(function (o) { return o.f.first; });
    var cont = firsts.length, capp = firsts.filter(function (o) { return o.f.apps; }).length, cpaid = firsts.filter(function (o) { return o.f.paid; }).length;
    var cp = {}; FU_COUPLES.forEach(function (k) { var m = meas.filter(function (o) { return o.f.owner === k.k; }); cp[k.k] = { t: m.length, ok: m.filter(function (o) { return o.f.first && o.f.first <= o.x.dl; }).length }; });
    return {
      n: F.length, meas: meas.length, ontime: ontime.length, rate: meas.length ? Math.round(100 * ontime.length / meas.length) : null,
      avg: cont ? Math.round(firsts.reduce(function (s, o) { return s + (o.f.first - o.x.start); }, 0) / cont / 3600e3) : null,
      cont: cont, capp: capp, cpaid: cpaid, conv: cont ? Math.round(100 * capp / cont) : null,
      intr: F.filter(function (o) { return o.f.intr; }).length, will: F.filter(function (o) { return o.f.will; }).length, apps: F.filter(function (o) { return o.f.apps; }).length, paid: F.filter(function (o) { return o.f.paid; }).length, cp: cp
    };
  }
  function fbRange(p) {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth(), now = Date.now();
    if (p === "month") { var a = new Date(y, m, 1).getTime(); return [a, now + 1, new Date(y, m - 1, 1).getTime(), a]; }
    if (p === "year") { var b = new Date(y, 0, 1).getTime(); return [b, now + 1, new Date(y - 1, 0, 1).getTime(), new Date(y - 1, d.getMonth(), d.getDate()).getTime()]; }
    return [now - 90 * 864e5, now + 1, now - 180 * 864e5, now - 90 * 864e5];
  }
  function fbName(e) { var t = ttl(e), p = t.split(/\s+[-–·]\s+/); return { n: p[0], rest: p.slice(1).join(" · ") }; }
  function fbCity(e) { var a = String(e.address || "").split(","); return a.length >= 3 ? a[a.length - 2].trim() : ""; }
  function fbAgo(d) { return d <= 0 ? xx("hoy", "today") : d === 1 ? xx("ayer", "yesterday") : xx("hace " + d + " días", d + " days ago"); }
  function fbCal(iso, gray) { return '<div class="fb-cal' + (gray ? " g" : "") + '"><small>' + esc(la(iso, { month: "short" }).replace(".", "").toUpperCase()) + "</small><b>" + esc(la(iso, { day: "numeric" })) + "</b></div>"; }
  function fbSummary() {
    var me = String(((K.me && K.me()) || {}).email || "").toLowerCase(), mine = FU_COUPLES.filter(function (c) { return c.e.indexOf(me) >= 0; })[0];
    return fbLoad().then(function (D) { return D.map(fbEvent).filter(function (x) { return !x.archived && x.F.length && x.pend; }).map(function (x) { return { id: x.e.id, name: fbName(x.e).n, sub: [fbName(x.e).rest, fbCity(x.e)].filter(Boolean).join(" · "), pend: x.pend, mine: mine ? x.F.filter(function (f) { return f.st === "pend" && f.owner === mine.k; }).length : null, late: Date.now() > x.dl, dl: x.dl, days: x.days }; }); });
  }
  function fbCount() { return fbLoad().then(function (D) { return D.map(fbEvent).filter(function (x) { return !x.archived && x.F.length; }).reduce(function (s, x) { return s + x.pend; }, 0); }); }

  function board() {
    K.loading("follow", xx("Seguimiento", "Follow-ups"));
    fbLoad(true).then(function (D) { fbPaint(D); }).catch(function (er) { K.put(K.hero0(xx("No pudimos cargar el seguimiento", "We couldn't load the follow-ups"), esc(K.errMsg(er)))); });
  }
  function fbPaint(D) {
    var E = D.map(fbEvent).filter(function (x) { return x.F.length; });
    var open = E.filter(function (x) { return !x.archived; }), arch = E.filter(function (x) { return x.archived; });
    open.sort(function (a, b) { return (a.complete - b.complete) || (b.start - a.start); });
    var me = String(((K.me && K.me()) || {}).email || "").toLowerCase(), mine = FU_COUPLES.filter(function (c) { return c.e.indexOf(me) >= 0; })[0];
    var myN = mine ? open.reduce(function (s, x) { return s + x.F.filter(function (f) { return f.st === "pend" && f.owner === mine.k; }).length; }, 0) : null;
    var boss = K.has("president", "admin");
    var R = fbRange(FB_PER), S = fbStats(E, R[0], R[1]), P = fbStats(E, R[2], R[3]);
    var sum = function (k) { return open.reduce(function (s, x) { return s + x[k]; }, 0); };
    var lateN = open.reduce(function (s, x) { return s + (Date.now() > x.dl ? x.pend : 0); }, 0), late7 = open.reduce(function (s, x) { return s + (x.days > 9 ? x.pend : 0); }, 0);
    var per = [["month", xx("Este mes", "This month")], ["90", xx("Últimos 90 días", "Last 90 days")], ["year", String(new Date().getFullYear())]];
    var was = function (a, b, unit) { return a == null || b == null ? '<span class="fb-tr">' + xx("Primer periodo con datos", "First period with data") + "</span>" : '<span class="fb-tr">' + xx("Antes ", "Before ") + a + unit + " → " + xx("ahora ", "now ") + b + unit + "</span>"; };
    var ring = function (v) { var C = 2 * Math.PI * 32, L = v == null ? 0 : C * v / 100; return '<svg class="fb-ring" viewBox="0 0 78 78"><circle cx="39" cy="39" r="32" fill="none" stroke="#E6E1D3" stroke-width="9"/><circle cx="39" cy="39" r="32" fill="none" stroke="' + (v >= 90 ? "#1E8449" : "#C9A23A") + '" stroke-width="9" stroke-dasharray="' + L.toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 39 39)" stroke-linecap="round"/><text x="39" y="45" text-anchor="middle">' + (v == null ? "—" : v + "%") + "</text></svg>"; };
    var fmax = Math.max(1, S.n);
    var fun = [[xx("Por llamar", "To call"), S.n, "#0B1F4D"], [xx("Contactados", "Contacted"), S.cont, "#0B1F4D"], [xx("Interesados", "Interested"), S.intr, "#2E4A86"], [xx("Van a aplicar", "Will apply"), S.will, "#D9B45A"], [xx("Aplicaron", "Applied"), S.apps, "#C9A23A"], [xx("Pagaron", "Paid"), S.paid, "#1E8449"]];
    var cps = FU_COUPLES.filter(function (c) { return boss || (mine && c.k === mine.k); }).map(function (c) { var v = S.cp[c.k], pc = v.t ? Math.round(100 * v.ok / v.t) : null; return '<div class="fb-cpr"><span>' + esc(xx(c.n, c.en).replace(/\s(Guerra|Ramírez|Uribe|Ballon)$/, "")) + '</span><div class="fb-tk"><i style="width:' + (pc || 0) + "%;background:" + (pc == null ? "transparent" : pc >= 90 ? "#1E8449" : pc >= 60 ? "#C9A23A" : "#C0392B") + '"></i><em></em></div><b>' + (pc == null ? "—" : pc + "%") + "</b></div>"; }).join("");
    var ind = '<div class="fb-sec"><span>' + xx("Indicadores", "Indicators") + '</span><div class="fb-per">' + per.map(function (p) { return '<button data-per="' + p[0] + '"' + (FB_PER === p[0] ? ' class="on"' : "") + ">" + p[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="fb-top"><div class="fb-k fb-k1" style="border-top-color:#C9A23A">' + ring(S.rate) + '<div><div class="fb-lb">' + xx("LLAMADOS EN 48 HORAS", "CALLED WITHIN 48 HOURS") + "</div><div>" + S.ontime + xx(" de ", " of ") + S.meas + xx(" familias", " families") + '</div><span class="fb-tr">' + xx("Meta: 90%", "Goal: 90%") + "</span>" + was(P.rate, S.rate, "%") + "</div></div>" +
      '<div class="fb-k" style="border-top-color:#0B1F4D"><div class="fb-lb">' + xx("PRIMERA LLAMADA", "FIRST CALL") + '</div><div class="fb-big" style="color:#0B1F4D">' + (S.avg == null ? "—" : S.avg + " h") + '</div><span class="fb-tr">' + xx("en promedio después del evento", "on average after the event") + "</span>" + was(P.avg, S.avg, " h") + "</div>" +
      '<div class="fb-k" style="border-top-color:#C0392B"><div class="fb-lb">' + xx("ATRASADOS", "OVERDUE") + '</div><div class="fb-big" style="color:#C0392B">' + lateN + '</div><span class="fb-tr">' + xx("sin llamar después de 48 horas", "not called after 48 hours") + "</span>" + (late7 ? '<span class="fb-tr" style="color:#C0392B">' + late7 + xx(" con más de 7 días", " more than 7 days") + "</span>" : "") + "</div>" +
      '<div class="fb-k" style="border-top-color:#1E8449"><div class="fb-lb">' + xx("DE LLAMADA A APLICACIÓN", "FROM CALL TO APPLICATION") + '</div><div class="fb-big" style="color:#1E8449">' + (S.conv == null ? "—" : S.conv + "%") + '</div><span class="fb-tr">' + S.capp + xx(" de ", " of ") + S.cont + xx(" contactados aplicaron", " contacted applied") + '</span><span class="fb-tr">' + S.cpaid + xx(" ya pagaron", " already paid") + "</span></div></div>" +
      '<div class="fb-row"><div class="fb-k" style="border-top-color:#0B1F4D"><div class="fb-lb">' + xx("DEL EVENTO A LA MEMBRESÍA", "FROM EVENT TO MEMBERSHIP") + "</div>" + fun.map(function (f) { return '<div class="fb-fn"><span>' + f[0] + '</span><i style="width:' + Math.max(2, Math.round(100 * f[1] / fmax)) + "%;background:" + f[2] + '"></i><b>' + f[1] + "</b></div>"; }).join("") + "</div>" +
      '<div class="fb-k" style="border-top-color:#C9A23A"><div class="fb-lb">' + (boss ? xx("LLAMADOS EN 48 HORAS POR MATRIMONIO", "CALLED WITHIN 48 HOURS BY COUPLE") : xx("SU CUMPLIMIENTO EN 48 HORAS", "YOUR 48-HOUR RATE")) + "</div>" + (cps || '<p class="fb-tr">' + xx("Sin familias asignadas en este periodo.", "No families assigned in this period.") + "</p>") + '<span class="fb-tr">' + xx("La rayita azul es la meta de 90%", "The blue mark is the 90% goal") + "</span></div></div>";
    var tiles = '<div class="fb-sec"><span>' + xx("Eventos abiertos", "Open events") + "</span></div>" +
      '<div class="fb-tiles"><div class="fb-t r"><b>' + sum("pend") + "</b><span>" + xx("Por contactar", "To contact") + '</span></div><div class="fb-t" style="border-top-color:#1E8449"><b style="color:#1E8449">' + sum("done") + "</b><span>" + xx("Ya contactados", "Contacted") + '</span></div><div class="fb-t" style="border-top-color:#C9A23A"><b style="color:#9A7520">' + sum("apps") + "</b><span>" + xx("Aplicaron", "Applied") + '</span></div><div class="fb-t" style="border-top-color:#0B1F4D"><b style="color:#0B1F4D">' + open.filter(function (x) { return !x.complete; }).length + "</b><span>" + xx("Eventos abiertos", "Open events") + "</span></div></div>";
    var ST = { ok: ["g", xx("Completo", "Complete")], "in": ["y", xx("Dentro de 48 h", "Within 48 h")], late: ["r", xx("Atrasado", "Overdue")], late30: ["rr", xx("Atrasado · 30+ días", "Overdue · 30+ days")] };
    var row = function (x) {
      var e = x.e, nm = fbName(e), pc = x.tot ? Math.round(100 * x.done / x.tot) : 100, s = ST[x.status], left = Math.max(1, Math.ceil((x.last + 3 * 864e5 - Date.now()) / 864e5));
      return '<a class="fb-r" href="#/staff/event/' + e.id + '/follow"><div class="fb-ev">' + fbCal(e.starts_at) + '<div><div class="fb-nm">' + esc(nm.n) + '</div><div class="fb-sub">' + esc([nm.rest, fbCity(e)].filter(Boolean).join(" · ")) + " · " + fbAgo(x.days) + "</div></div></div>" +
        '<div class="fb-av"><span>' + x.done + xx(" de ", " of ") + x.tot + '</span><div class="fb-bar"><i style="width:' + pc + "%" + (x.complete ? ";background:#1E8449" : "") + '"></i></div></div>' +
        '<div class="fb-n" data-l="' + xx("Por contactar", "To contact") + '"' + (x.pend ? ' style="color:#C0392B"' : "") + ">" + x.pend + '</div><div class="fb-n" data-l="' + xx("Aplicaron", "Applied") + '">' + x.apps + "</div>" +
        '<div class="fb-st"><span class="fb-pill ' + s[0] + '">' + s[1] + "</span>" + (x.complete ? (e.fu_state === "open" ? "" : '<small>' + xx(left === 1 ? "Se archiva mañana" : "Se archiva en " + left + " días", left === 1 ? "Archives tomorrow" : "Archives in " + left + " days") + "</small>") + '<button data-close="' + e.id + '">' + xx("Cerrar ahora", "Close now") + "</button>" : x.status === "late30" ? '<button data-close="' + e.id + '">' + xx("Cerrar", "Close") + "</button>" : "") + "</div></a>";
    };
    var tbl = '<div class="fb-tb"><div class="fb-h"><b>' + xx("EVENTO", "EVENT") + "</b><b>" + xx("AVANCE", "PROGRESS") + '</b><b class="c">' + xx("POR CONTACTAR", "TO CONTACT") + '</b><b class="c">' + xx("APLICARON", "APPLIED") + "</b><b>" + xx("ESTADO", "STATUS") + "</b></div>" +
      (open.length ? open.map(row).join("") : '<p class="fb-empty">' + xx("No hay eventos con seguimiento pendiente. Cuando termine un evento, aparece aquí.", "No events with pending follow-ups. When an event ends, it shows up here.") + "</p>") + "</div>" +
      '<p class="fb-hint">' + xx("Toque un evento para abrir su lista de llamadas.", "Tap an event to open its call list.") + "</p>";
    var yrs = {}; arch.forEach(function (x) { var y = new Date(x.start).getFullYear(); (yrs[y] = yrs[y] || []).push(x); });
    var ar = '<details class="fb-ar"' + (FB.arOpen ? " open" : "") + '><summary><span>' + '<svg class="kti" viewBox="0 0 24 24"><path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>' + xx("Terminados · ", "Finished · ") + arch.length + "</span><em>▾</em></summary>" +
      (arch.length ? Object.keys(yrs).sort().reverse().map(function (y) { return '<div class="fb-yr">' + y + "</div>" + yrs[y].map(function (x) { var e = x.e, nm = fbName(e); return '<div class="fb-r g"><div class="fb-ev">' + fbCal(e.starts_at, 1) + '<div><div class="fb-nm">' + esc(nm.n) + '</div><div class="fb-sub">' + esc([nm.rest, fbCity(e)].filter(Boolean).join(" · ")) + (e.fu_state === "closed" && e.fu_state_at ? xx(" · cerrado ", " · closed ") + esc(la(e.fu_state_at, { day: "numeric", month: "short" })) : xx(" · terminado ", " · finished ") + esc(la(new Date(x.last).toISOString(), { day: "numeric", month: "short" }))) + '</div></div></div><div class="fb-sub">' + x.done + xx(" de ", " of ") + x.tot + xx(" contactados", " contacted") + '</div><div class="fb-sub">' + x.apps + xx(" aplicaron", " applied") + '</div><div class="fb-lk"><a href="#/staff/event/' + e.id + '/follow">' + xx("Ver lista", "View list") + '</a> · <button data-open="' + e.id + '">' + xx("Reabrir", "Reopen") + "</button></div></div>"; }).join(""); }).join("") : '<p class="fb-empty">' + xx("Aquí se guardan los eventos cuando terminan su seguimiento.", "Events are kept here once their follow-up is done.") + "</p>") + "</details>";
    var sub = '<span>' + xx("Llamar a cada familia dentro de las 48 horas del evento", "Call every family within 48 hours of the event") + "</span>" + (myN != null ? '<span class="fb-mine">' + xx("Sus llamadas pendientes: ", "Your pending calls: ") + "<b>" + myN + "</b></span>" : "");
    var LT = []; E.forEach(function (x) { x.F.forEach(function (f) { if (f.cb && f.cb > fuToday() && f.st !== "app") LT.push({ x: x, f: f }); }); });
    LT.sort(function (a, b) { return a.f.cb.localeCompare(b.f.cb); });
    var cpN = function (k) { var c = FU_COUPLES.filter(function (z) { return z.k === k; })[0]; return c ? xx(c.n, c.en) : xx("Sin asignar", "Unassigned"); };
    var famN = function (i) { var P = (i.people || []).filter(function (p) { return !p.minor; }); return P.length ? P.map(function (p) { return p.name; }).join(" & ") : (i.church || ""); };
    var later = LT.length ? '<div class="fb-sec"><span>' + xx("Llamar más adelante", "Call later") + " · " + LT.length + '</span></div><div class="fb-tb fb-later">' + LT.slice(0, 12).map(function (o) { var d = Math.round((Date.parse(o.f.cb) - Date.parse(fuToday())) / 864e5); return '<a class="fb-r" href="#/staff/event/' + o.x.e.id + '/follow"><div class="fb-ev">' + fbCal(o.f.cb + "T12:00:00") + '<div><div class="fb-nm" style="font-size:15px">' + esc(famN(o.f.i)) + '</div><div class="fb-sub">' + esc(fbName(o.x.e).n) + " · " + esc(cpN(o.f.owner)) + '</div></div></div><div class="fb-sub">' + (o.f.i.status === "will_apply" ? xx("Prometió aplicar", "Promised to apply") : xx("Ahora no, después", "Not now, later")) + '</div><div class="fb-sub">' + (d === 1 ? xx("mañana", "tomorrow") : xx("en " + d + " días", "in " + d + " days")) + "</div><div></div></a>"; }).join("") + "</div>" + '<p class="fb-hint">' + xx("Cuando llega la fecha, la familia regresa sola a «Por contactar».", "When the date comes, the family goes back to “To contact” on its own.") + "</p>" : "";
    K.put(K.hero("follow", xx("Panel del equipo", "Team panel"), xx("Seguimiento", "Follow-ups"), sub) + K.body('<div class="fb">' + ind + tiles + tbl + later + ar + "</div>"));
    $$("[data-per]").forEach(function (b) { b.onclick = function () { FB_PER = b.dataset.per; fbPaint(D); }; });
    var arEl = $(".fb-ar"); if (arEl) arEl.ontoggle = function () { FB.arOpen = arEl.open; };
    var setSt = function (id, st, b) { b.disabled = true; K.rpc("staff_followup_close", { p_event: id, p_state: st }).then(function () { K.toast(st === "closed" ? xx("Seguimiento cerrado", "Follow-up closed") : xx("Seguimiento reabierto", "Follow-up reopened")); return fbLoad(true); }).then(fbPaint).catch(function (er) { b.disabled = false; K.toast(K.errMsg(er), true); }); };
    $$("[data-close]").forEach(function (b) { b.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = xx("¿Seguro? Cerrar", "Sure? Close"); return; } setSt(b.dataset.close, "closed", b); }; });
    $$("[data-open]").forEach(function (b) { b.onclick = function () { setSt(b.dataset.open, "open", b); }; });
  }

  window.KAIEVP = { init: function (k) { K = k; }, list: list, detail: detail, board: board, fuCount: fbCount, fuSummary: fbSummary };
})();
