// Formularios del sitio (antes los recibía Netlify Forms).
// El sitio manda POST "/" con form-name = contact | member-update | application.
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
  application: {
    subject: (f) => `New membership application ${f.app_no || ""} · ${f.name || ""}`.trim(),
    title: "A new membership application was submitted",
    fields: [["app_no", "Application"], ["name", "Name"], ["church", "Church"], ["city", "City"], ["email", "Email"], ["tier", "Fee"], ["language", "Language"]],
  },
};

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ok = () => new Response("OK", { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const bad = (n, t) => new Response(t, { status: n, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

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

  const rows = def.fields.filter(([k]) => f[k]).map(([k, label]) =>
    `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap">${esc(label)}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(f[k])}</td></tr>`).join("");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#0b1f4b;max-width:640px">
<h2 style="margin:0 0 12px;font-size:18px">${esc(def.title)}</h2>
<table style="border-collapse:collapse">${rows}</table>
<p style="margin-top:18px;color:#9ca3af;font-size:12px">Sent from ${esc(new URL(request.url).host)} · KAI website</p></div>`;
  const text = def.fields.filter(([k]) => f[k]).map(([k, label]) => `${label}: ${f[k]}`).join("\n");
  const reply = (f.email || "").split(/[,\s]+/).find((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));

  if (!env.RESEND_API_KEY) return bad(500, "Email not configured");
  const to = String(env.FORM_TO || "info@kaie44.org").split(",").map((x) => x.trim()).filter(Boolean);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.FORM_FROM || "KAI Website <website@kaie44.org>",
      to, subject: def.subject(f).slice(0, 200), html, text,
      ...(reply ? { reply_to: reply } : {}),
    }),
  }).catch(() => null);
  if (!r || !r.ok) return bad(502, "Could not send");
  return ok();
}
