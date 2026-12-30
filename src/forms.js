// Formularios del sitio (antes los recibía Netlify Forms).
// El sitio manda POST "/" con form-name = contact | member-update | application | camp-prep.
// Aquí se revisan y se avisa por correo al equipo con Resend (correo interno: en inglés).
// Secreto RESEND_API_KEY: lo pega Ismael en Cloudflare (nunca en GitHub).
// FORM_TO (en wrangler.jsonc): a quién le llegan los avisos.

const FORMS = {
  contact: {
    subject: (f) => `New contact message · ${f.name || "KAI website"}`,
    title: "New message from the contact form",
    fields: [["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["church", "Church"], ["topic", "Topic"], ["contact", "Preferred contact"], ["message", "Message"], ["consent", "Consent"], ["language", "Language"]],
  },
  "member-update": {
    subject: (f) => `Member info update · ${f.full_name || f.email || ""} ${f.credential_no ? "(" + f.credential_no + ")" : ""}`.trim(),
    title: "A member asked to update their information",
    fields: [["full_name", "Name"], ["credential_no", "Credential"], ["email", "Email"], ["changes", "Changes"], ["comments", "Comments"], ["phone", "Phone"], ["spouse_name", "Spouse"], ["church", "Church"], ["church_address", "Church address"], ["city", "City"], ["state", "State"], ["service_times", "Service times"], ["website", "Website"], ["language", "Language"]],
  },
  "camp-prep": {
    subject: (f) => `Youth camp 2027 · pre-meeting answers · ${f.name || f.email || ""}`.trim(),
    title: "Answers from the youth camp pre-meeting page (kaie44.org/campamento/preparacion)",
    to: ["ismael@kaie44.org"], // pedido de Ismael (23 dic 2026): estos avisos le llegan a él, no a info@
    fields: [["name", "Name"], ["email", "Email"], ["role", "Role"], ["progress", "Progress"], ["files", "Files uploaded"], ["summary", "Answers (in Spanish, as typed)"]],
  },
  application: {
    subject: (f) => `New membership application ${f.app_no || ""} · ${f.name || ""}`.trim(),
    title: "A new membership application was submitted",
    fields: [["app_no", "Application"], ["name", "Name"], ["church", "Church"], ["city", "City"], ["email", "Email"], ["tier", "Fee"], ["language", "Language"]],
  },
};

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ok = () => new Response("OK", { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const bad = (n, t) => new Response(t, { status: n, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

// Filtro de spam (igual que en institutomorphe.org). Invisible para la gente:
// la página pone _t (hora en que se abrió) y aquí se suman puntos por señales de robot.
// 3+ puntos: se descarta en silencio · 1–2: aviso con «⚠ Posible spam» · 0: normal.
// Campos que piden un enlace a propósito no cuentan en la revisión de enlaces:
// member-update.website y la línea «Website/Sitio web» de member-update.changes.
function spamScore(data) {
  const why = [];
  let score = 0;
  const t = Number(data._t || 0);
  const age = Date.now() - t;
  if (!t) { score += 2; why.push('no se envió desde la página'); }
  else if (age < 3000) { score += 2; why.push('se llenó en menos de 3 segundos'); }
  const skip = ['form-name', 'bot-field', '_t', 'email', 'language', 'idioma', 'website', 'credential_no', 'summary', 'files'];
  const text = Object.entries(data).filter(([k]) => !skip.includes(k)).map(([k, v]) => {
    let s = String(v);
    if (k === 'changes') s = s.split('\n').filter((l) => !/^\s*(website|sitio web)\s*:/i.test(l)).join('\n');
    return s;
  }).join(' \n ');
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(link|ru|xyz|top|click|shop|online|site|info)\b/i.test(text)) { score += 2; why.push('trae un enlace'); }
  if (/\$\s?\d{1,3}(,\d{3}){2,}|\b(crypto|bitcoin|casino|viagra|seo|backlinks?|loan|forex|betting)\b/i.test(text)) { score += 2; why.push('palabras típicas de estafa'); }
  const caps = text.replace(/[^A-Za-zÁÉÍÓÚÑ]/g, '');
  if (caps.length > 25 && caps === caps.toUpperCase()) { score += 1; why.push('todo en mayúsculas'); }
  const nm = String(data.nombre || data.name || data.full_name || '').trim().toLowerCase();
  if (nm && ['estado', 'ciudad', 'titulo', 'apellido', 'city', 'state', 'company', 'church', 'phone', 'message'].some((k) => String(data[k] || '').trim().toLowerCase() === nm)) { score += 1; why.push('el nombre se repite en otros campos'); }
  return { score, why };
}

export async function form(request, env) {
  // Solo desde el mismo sitio (kaie44.org, la vista previa o la dirección temporal de Cloudflare)
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return bad(403, "Forbidden");
  if (Number(request.headers.get("content-length") || 0) > 20000) return bad(413, "Too large");

  let data;
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/x-www-form-urlencoded")) data = new URLSearchParams(await request.text());
    else if (ct.includes("multipart/form-data")) data = await request.formData();
    else return bad(415, "Unsupported");
  } catch (_) { return bad(400, "Bad request"); }
  const f = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") f[k] = v.slice(0, 5000).trim();

  const def = FORMS[f["form-name"]];
  if (!def) return bad(400, "Unknown form");
  if (f["bot-field"]) return ok(); // trampa para robots: se acepta y no se manda nada
  const spam = spamScore(f);
  if (spam.score >= 3) return ok(); // casi seguro robot: se acepta y no se manda nada (para que no aprenda)
  const warn = spam.score > 0
    ? `<p style="margin:0 0 14px;padding:10px 12px;background:#fdecea;border-left:4px solid #C0392B;color:#7b1d14">⚠ Posible spam: ${esc(spam.why.join(", "))}. Revíselo antes de responder.</p>` : "";

  const rows = def.fields.filter(([k]) => f[k]).map(([k, label]) =>
    `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap">${esc(label)}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(f[k])}</td></tr>`).join("");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#0b1f4b;max-width:640px">
${warn}<h2 style="margin:0 0 12px;font-size:18px">${esc(def.title)}</h2>
<table style="border-collapse:collapse">${rows}</table>
<p style="margin-top:18px;color:#9ca3af;font-size:12px">Sent from ${esc(new URL(request.url).host)} · KAI website</p></div>`;
  const text = (spam.score > 0 ? `⚠ Posible spam: ${spam.why.join(", ")}\n\n` : "") + def.fields.filter(([k]) => f[k]).map(([k, label]) => `${label}: ${f[k]}`).join("\n");
  const reply = (f.email || "").split(/[,\s]+/).find((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));

  if (!env.RESEND_API_KEY) return bad(500, "Email not configured");
  const to = def.to || String(env.FORM_TO || "info@kaie44.org").split(",").map((x) => x.trim()).filter(Boolean);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.FORM_FROM || "KAI Website <website@kaie44.org>",
      to, subject: ((spam.score > 0 ? "⚠ Posible spam · " : "") + def.subject(f)).slice(0, 200), html, text,
      ...(reply ? { reply_to: reply } : {}),
    }),
  }).catch(() => null);
  if (!r || !r.ok) return bad(502, "Could not send");
  if (f["form-name"] === "application" && spam.score === 0) await ivNotice(f, env, request);
  return ok();
}

// Cita nueva: UN solo correo a los coordinadores de entrevistas (Alan y José Luis) con el botón para confirmarla.
// La página /staff/interviews/confirm/<aplicación> pide la sesión del panel; ahí escogen «Voy yo / Vamos los dos» y su Zoom.
const IV_COORDS = ["alan@kaie44.org", "joseluis@kaie44.org"];
async function ivNotice(f, env, request) {
  if (!/^[0-9a-f-]{36}$/i.test(f.app_id || "") || !f.iv_at) return;
  const at = new Date(f.iv_at);
  if (isNaN(at) || at < Date.now() - 864e5 || at > Date.now() + 40 * 864e5) return;
  const tz = { timeZone: "America/Los_Angeles" };
  const end = new Date(at.getTime() + 45 * 60e3);
  const day = at.toLocaleDateString("en-US", { ...tz, weekday: "long", month: "long", day: "numeric" });
  const hm = (d) => d.toLocaleTimeString("en-US", { ...tz, hour: "numeric", minute: "2-digit" });
  const when = `${day} · ${hm(at)} – ${hm(end)} (Pacific)`;
  const site = new URL(request.url).origin;
  const url = `${site}/staff/interviews/confirm/${f.app_id}`;
  const row = (k, v) => v ? `<tr><td style="padding:8px 14px;color:#6b7488;font-size:13px;width:32%;border-top:1px solid #eef0f4">${esc(k)}</td><td style="padding:8px 14px;font-size:14px;color:#101828;border-top:1px solid #eef0f4">${esc(v)}</td></tr>` : "";
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;color:#101828">
<div style="border-top:4px solid #b8892e;padding:22px 0 6px"><div style="font-size:12px;letter-spacing:.12em;color:#b8892e;font-weight:bold">NEW WELCOME CONVERSATION</div>
<h2 style="margin:6px 0 4px;font-size:21px;color:#0b1f4b">${esc(f.name || "")}</h2><p style="margin:0;font-size:15px;color:#9a7520;font-weight:bold">${esc(when)}</p></div>
<p style="font-size:14px;line-height:1.6;color:#4a5366">Hi Alan and José Luis, a new applicant booked a welcome conversation. Whoever takes it, tap the button, choose <b>Just me</b> or <b>Both of us</b>, and confirm with your Zoom link. The family gets their confirmation right away.</p>
<table style="border-collapse:collapse;width:100%;border:1px solid #e3e6ee;border-top:0">${row("Applicant", f.name)}${row("Church", f.church)}${row("City", f.city)}${row("Application", f.app_no)}${row("Email", f.email)}${row("Language", f.language === "en" ? "English" : "Spanish")}</table>
<p style="margin:22px 0"><a href="${url}" style="display:inline-block;background:#0b1f4b;color:#fff;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 24px;border-radius:4px">Confirm the appointment</a></p>
<p style="font-size:13px;color:#6b7488;line-height:1.5">The page opens in the team panel (sign in with your KAI email if it asks). If one of you already confirmed it, the page says so. Your Zoom link is saved the first time, so next time it's filled in for you.</p>
<p style="font-size:14px;color:#101828">Blessings,<br><b>Kingdom Alliance International</b></p></div>`;
  const text = `New welcome conversation\n${f.name || ""}\n${when}\nChurch: ${f.church || ""}\nApplication: ${f.app_no || ""}\n\nConfirm the appointment: ${url}`;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": "ivnew-" + f.app_id },
    body: JSON.stringify({ from: env.FORM_FROM || "KAI Website <website@kaie44.org>", to: IV_COORDS, subject: `New welcome conversation · ${f.name || ""} · ${day}`.slice(0, 200), html, text }),
  }).catch(() => null);
}
