/* KAI · Recursos para miembros en el sitio web (/resources).
   Lee recursos/catalogo.json (el mismo que usa el app). Cualquiera puede ver lo que hay;
   descargar es solo para miembros con cuota pagada (res_access en Supabase).
   Los archivos que viven en /recursos/… se piden a la carpeta privada «recursos» de Supabase Storage
   con un enlace temporal; los demás (p. ej. /anuario/…) se abren directo. Prefijo CSS: rw- */
(function () {
  var CAT = null, ACC = null, ROOT = null, LOADING = false;
  function es() { try { return window.L === "es"; } catch (e) { return true; } }
  function T(a, b) { return es() ? a : b; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tx(o, k) { return o ? (es() ? (o[k + "_es"] || o[k + "_en"] || o[k === "" ? "es" : k]) : (o[k + "_en"] || o[k + "_es"])) : ""; }
  function nm(o) { return es() ? (o.es || o.en) : (o.en || o.es); }
  function sb() { return window.KAI && window.KAI.sb; }
  function today() { try { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function live(it) { return !it.date || it.date <= today(); }
  function isNew(it) { return it.new_until && it.new_until >= today(); }
  function cover(it) { var c = it.cover || {}; return es() ? (c.es || c.en) : (c.en || c.es); }
  function sub() { var r = (window.KR && KR() || "").replace(/^#\//, "").split(/[?#]/)[0]; var m = r.match(/^resources\/([a-z0-9_-]+)/i); return m ? m[1] : ""; }

  var IC = {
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
    ext: '<path d="M14 5h5v5M19 5l-8 8"/><path d="M17 14v5H5V7h5"/>'
  };
  function ic(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || IC.doc) + "</svg>"; }

  function load() {
    if (CAT || LOADING) return; LOADING = true;
    fetch("/recursos/catalogo.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { CAT = d; try { localStorage.setItem("kai-rs-cat", JSON.stringify(d)); } catch (e) {} })
      .catch(function () { try { CAT = JSON.parse(localStorage.getItem("kai-rs-cat") || "null"); } catch (e) {} if (!CAT) CAT = { err: 1 }; })
      .then(function () { LOADING = false; paint(); });
  }
  function access() {
    var c = sb(); if (!c) return Promise.resolve({ ok: false, state: "none", signed: false });
    return c.auth.getSession().then(function (r) {
      var s = r.data && r.data.session; if (!s) return { ok: false, state: "none", signed: false };
      return c.rpc("res_access").then(function (x) { var d = x.data || {}; return { ok: !!d.ok, state: d.state || "none", signed: true }; });
    }).catch(function () { return { ok: false, state: "none", signed: false }; });
  }

  function hero() {
    return '<div class="hero sm"><div class="wrap"><div class="eyebrow">' + T("Para miembros", "For members") + "</div><h1>" + T("Recursos", "Resources") +
      '</h1><p class="rw-hp">' + T("Material gratis para su ministerio. Descárguelo y úselo en su iglesia.", "Free material for your ministry. Download it and use it in your church.") + "</p></div></div>";
  }
  function card(it) {
    var cv = cover(it);
    return '<button type="button" class="rw-it" data-rw-it="' + esc(it.id) + '"><span class="rw-cv">' + (cv ? '<img src="' + esc(cv) + '" alt="" loading="lazy">' : ic("doc")) +
      (isNew(it) ? '<i class="rw-new">' + T("Nuevo", "New") + "</i>" : "") + '</span><b>' + esc(nm(it)) + "</b><small>" + esc(tx(it, "meta")) + "</small></button>";
  }
  function items(cat) { return (CAT.items || []).filter(function (it) { return live(it) && (!cat || it.cat === cat); }).sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); }); }

  function homeHTML() {
    var nw = items().filter(isNew), h = "";
    if (nw.length) h += '<h2 class="rw-h">' + T("Nuevo este mes", "New this month") + '</h2><div class="rw-grid">' + nw.map(card).join("") + "</div>";
    h += '<h2 class="rw-h">' + T("Categorías", "Categories") + '</h2><div class="rw-cats">' + (CAT.categories || []).map(function (c) {
      var n = items(c.id).length;
      return '<a class="rw-cat' + (c.gold ? " gold" : "") + (n ? "" : " soon") + '" ' + (n ? 'href="#/resources/' + esc(c.id) + '"' : 'aria-disabled="true"') + '><span class="rw-ic">' + ic(c.icon) + "</span><b>" + esc(nm(c)) +
        "</b><small>" + esc(tx(c, "sub")) + '</small><em>' + (n ? n + " " + (n === 1 ? T("recurso", "resource") : T("recursos", "resources")) : T("Pronto", "Coming soon")) + "</em></a>";
    }).join("") + "</div>";
    return h;
  }
  function catHTML(id) {
    var c = (CAT.categories || []).filter(function (x) { return x.id === id; })[0];
    if (!c) return homeHTML();
    var list = items(id), h = '<a class="rw-back" href="#/resources">‹ ' + T("Todos los recursos", "All resources") + '</a><h2 class="rw-h big"><span class="rw-ic">' + ic(c.icon) + "</span>" + esc(nm(c)) + "</h2>";
    if (!list.length) h += '<p class="rw-empty">' + T("Pronto habrá recursos en esta sección.", "Resources for this section are coming soon.") + "</p>";
    else if (c.by_month) {
      var g = {}; list.forEach(function (it) { var k = (it.date || "").slice(0, 7); (g[k] = g[k] || []).push(it); });
      Object.keys(g).sort().reverse().forEach(function (k) {
        var d = new Date(k + "-15T12:00:00"); h += '<h3 class="rw-mo">' + esc(d.toLocaleDateString(es() ? "es-MX" : "en-US", { month: "long", year: "numeric" })) + '</h3><div class="rw-grid">' + g[k].map(card).join("") + "</div>";
      });
    } else h += '<div class="rw-grid">' + list.map(card).join("") + "</div>";
    var note = tx(c, "note"); if (note) h += '<p class="rw-note">' + esc(note) + "</p>";
    return h;
  }
  function paint() {
    if (!ROOT) return;
    if (!CAT) { ROOT.innerHTML = hero() + '<section class="s"><div class="wrap"><p class="rw-empty">' + T("Cargando…", "Loading…") + "</p></div></section>"; return; }
    if (CAT.err) { ROOT.innerHTML = hero() + '<section class="s"><div class="wrap"><p class="rw-empty">' + T("No pudimos cargar los recursos. Intente de nuevo.", "We couldn't load the resources. Please try again.") + ' <button type="button" class="btn navy" data-rw-retry>' + T("Reintentar", "Try again") + "</button></p></div></section>"; return; }
    var id = sub();
    ROOT.innerHTML = hero() + '<section class="s rw"><div class="wrap">' + (id ? catHTML(id) : homeHTML()) + "</div></section>";
  }

  /* ---------- hoja del recurso / aviso para quien no es miembro ---------- */
  function sheet(html) {
    close(); var d = document.createElement("div"); d.className = "rw-ov"; d.innerHTML = '<div class="rw-sh" role="dialog" aria-modal="true"><button type="button" class="rw-x" data-rw-x aria-label="' + T("Cerrar", "Close") + '">' + ic("x") + "</button>" + html + "</div>";
    document.body.appendChild(d); document.body.classList.add("rw-lock"); var b = d.querySelector(".rw-x"); if (b) b.focus();
  }
  function close() { var o = document.querySelector(".rw-ov"); if (o) o.remove(); document.body.classList.remove("rw-lock"); }
  function gateHTML(a) {
    var st = a.state, h = '<div class="rw-gate"><span class="rw-lk">' + ic("lock") + "</span><h3>" + T("Esta área es solo para miembros", "This area is for members only") + "</h3><p>" +
      T("Los miembros de KAI reciben certificados, guiones de ceremonias, el boletín mensual, el Anuario Pastoral y más, gratis para su ministerio.", "KAI members get certificates, ceremony scripts, the monthly newsletter, the Pastoral Planner and more, free for their ministry.") + '</p><div class="rw-acts">';
    if (!a.signed) h += '<a class="btn gold" href="#/join">' + T("Hacerme miembro", "Become a member") + '</a><a class="btn navy" href="#/membership">' + T("Ya soy miembro · Entrar", "I'm a member · Sign in") + "</a>";
    else if (st === "applied") h += '<a class="btn gold" href="#/membership">' + T("Pagar mi cuota", "Pay my dues") + '</a><a class="btn navy" href="#/membership">' + T("Ver mi aplicación", "View my application") + "</a>";
    else if (st === "expired") h += '<a class="btn gold" href="#/membership">' + T("Renovar mi membresía", "Renew my membership") + "</a>";
    else h += '<a class="btn gold" href="#/join">' + T("Hacerme miembro", "Become a member") + '</a><a class="btn navy" href="#/join">' + T("Conocer los beneficios", "See the benefits") + "</a>";
    return h + "</div></div>";
  }
  function openItem(id) {
    var it = (CAT.items || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var cv = cover(it), L0 = es() ? "es" : "en";
    var files = (it.files || []).slice().sort(function (a, b) { return (a.lang === L0 ? 0 : 1) - (b.lang === L0 ? 0 : 1); });
    var top = '<div class="rw-top">' + (cv ? '<img src="' + esc(cv) + '" alt="">' : "") + "<div><h3>" + esc(nm(it)) + "</h3><p>" + esc(tx(it, "desc")) + '</p><small>' + esc(tx(it, "meta")) + "</small></div></div>";
    sheet(top + '<div class="rw-files" id="rw-files"><p class="rw-wait">' + T("Revisando su acceso…", "Checking your access…") + "</p></div>");
    (ACC ? Promise.resolve(ACC) : access()).then(function (a) {
      ACC = a; var box = document.getElementById("rw-files"); if (!box) return;
      if (!a.ok) { box.innerHTML = gateHTML(a); return; }
      box.innerHTML = files.map(function (f, i) {
        return '<button type="button" class="rw-dl' + (i ? "" : " main") + '" data-rw-f="' + esc(it.id) + "|" + i + '">' + ic(f.type === "link" ? "ext" : "dl") + "<span>" + esc(es() ? f.label_es : f.label_en) + "</span>" + (f.mb ? "<small>" + esc(f.mb) + " MB</small>" : "") + "</button>";
      }).join("") + '<p class="rw-msg" id="rw-msg" role="status"></p>';
      box._files = files;
    });
  }
  function getFile(btn) {
    var box = document.getElementById("rw-files"), i = +btn.dataset.rwF.split("|")[1], f = box && box._files && box._files[i], msg = document.getElementById("rw-msg");
    if (!f) return;
    var url = f.url || "", m = url.match(/^\/recursos\/(.+)$/);
    if (!m) { window.open(url, "_blank", "noopener"); return; }
    var w = window.open("", "_blank");
    if (msg) msg.textContent = T("Preparando su descarga…", "Preparing your download…");
    sb().storage.from("recursos").createSignedUrl(decodeURIComponent(m[1]), 600, { download: m[1].split("/").pop() }).then(function (r) {
      if (r.error || !r.data) throw r.error || 0;
      if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl;
      if (msg) msg.textContent = "";
    }).catch(function () { if (w) w.close(); if (msg) msg.textContent = T("No pudimos preparar el archivo. Intente de nuevo.", "We couldn't prepare the file. Please try again."); });
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-rw-it],[data-rw-x],[data-rw-f],[data-rw-retry],.rw-ov,.rw-gate a");
    if (!t) return;
    if (t.matches(".rw-gate a")) { close(); return; }
    if (t.dataset.rwIt) { e.preventDefault(); openItem(t.dataset.rwIt); return; }
    if (t.hasAttribute("data-rw-x") || t.classList.contains("rw-ov") && e.target === t) { close(); return; }
    if (t.dataset.rwF) { getFile(t); return; }
    if (t.hasAttribute("data-rw-retry")) { CAT = null; paint(); load(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  window.KAIRES = {
    view: function (v) {
      ROOT = document.getElementById("rsx");
      if (v !== "res") { close(); return; }
      ACC = null; paint(); load();
      if (sb()) sb().auth.onAuthStateChange && !window.__rwAuth && (window.__rwAuth = sb().auth.onAuthStateChange(function () { ACC = null; }));
      window.scrollTo(0, 0);
    }
  };
})();
